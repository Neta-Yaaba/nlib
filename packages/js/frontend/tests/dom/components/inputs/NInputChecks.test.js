import { describe, it, assert } from '../../../index.js';
import { NCheckButton, NCheckOption, NInput, NInputChecks, NRequestPanel } from '../../../../index.js';

describe('NInputChecks (dom/components/inputs/NInputChecks.js)', () => {
    it('hérite de NInput, gère les NCheckOption, checkAll et min/maxLength', () => {
        const checks = new NInputChecks({
            label: 'Rôles',
            checkAll: true,
            minLength: 1,
            maxLength: 2,
            dataList: [
                { id: 1, ITEM_TITLE: 'Lecteur', ITEM_VALUE: 'reader' },
                { id: 2, ITEM_TITLE: 'Éditeur', ITEM_VALUE: 'editor' },
                { id: 3, ITEM_TITLE: 'Admin', ITEM_VALUE: 'admin' }
            ]
        });

        assert.equal(checks instanceof NInput, true);
        assert.equal(checks.hasClass('n-inputchecks'), true);
        assert.equal(checks.getCheckDataListTag() instanceof NRequestPanel, true);
        assert.equal(checks.getCheckAllButtonTag() instanceof NCheckButton, true);
        assert.equal(checks.getCheckDataListTag().getItemCount(), 3);
        assert.equal(checks.getCheckDataListTag().getItemAt(0) instanceof NCheckOption, true);

        // Sélection d'une option -> état indéterminé sur checkAll
        checks.getCheckDataListTag().getItemAt(0).element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.deepEqual(checks.getValue(), ['reader']);
        assert.equal(checks.getCheckAllButtonTag().isIndeterminate(), true);
        assert.equal(checks.validate().isValid, true);

        // Tout sélectionner -> dépasse maxLength (3 > 2)
        checks.onCheckAll(true);
        assert.deepEqual(checks.getValue(), ['reader', 'editor', 'admin']);
        assert.equal(checks.validate().code, 'maxlength');

        // setValue par chaîne CSV
        checks.setValue('editor,admin');
        assert.deepEqual(checks.getValue(), ['editor', 'admin']);
        assert.equal(checks.validate().isValid, true);

        // Tout désélectionner
        checks.onCheckAll(false);
        assert.equal(checks.getValue(), null);

        checks.destroy();
        assert.equal(checks.isDestroyed, true);
    });
});
