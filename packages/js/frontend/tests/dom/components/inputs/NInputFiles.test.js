import { describe, it, assert } from '../../../index.js';
import { NButton, NFileOption, NInput, NInputFiles } from '../../../../index.js';
import { NWorker } from '../../../../../backend/index.js';

describe('NInputFiles (dom/components/inputs/NInputFiles.js)', () => {
    it('hérite de NInput, charge des fichiers, gère NFileOption et valide min/maxFile', async () => {
        const origRequestWorker = NWorker.requestWorker;
        NWorker.requestWorker = async (action, params) => {
            if (action === 'headFile') {
                return {
                    ok: true,
                    headers: {
                        'content-type': 'image/png',
                        'content-length': '1024'
                    }
                };
            }
            return origRequestWorker.call(NWorker, action, params);
        };

        try {
            const field = NInputFiles.create({
                label: 'Pièces jointes',
                typeFiles: 'image/*',
                minFile: 2,
                maxFile: 3
            });

            assert.equal(field instanceof NInput, true);
            assert.equal(field.hasClass('n-inputfiles'), true);
            assert.equal(field.getTypeFiles(), 'image/*');
            assert.equal(field.getMinFile(), 2);
            assert.equal(field.getMaxFile(), 3);
            assert.equal(field.getChooserButtonTag() instanceof NButton, true);

            // Chargement de 2 fichiers
            field.setValue(['/uploads/a.png', '/uploads/b.png']);
            await new Promise((r) => setTimeout(r, 20));
            assert.deepEqual(field.getListUrl(), ['/uploads/a.png', '/uploads/b.png']);
            assert.equal(field.getFilesContainerTag().isShow(), true);
            assert.equal(field.getFilesContainerTag().children.length, 2);
            assert.equal(field.getFilesContainerTag().children[0] instanceof NFileOption, true);
            assert.equal(field.validate().isValid, true);

            // Suppression du premier fichier -> passe sous minFile (1 < 2)
            field.getFilesContainerTag().children[0].deleteItem();
            assert.deepEqual(field.getListUrl(), ['/uploads/b.png']);
            assert.equal(field.validate().code, 'minfile');

            // Réinitialisation complète
            field.setValue(null);
            assert.deepEqual(field.getListUrl(), []);
            assert.equal(field.getFilesContainerTag().isShow(), false);
            assert.equal(field.formatFileSize(2048), '2.0 Ko');

            field.destroy();
        } finally {
            NWorker.requestWorker = origRequestWorker;
        }
    });
});
