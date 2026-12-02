import { describe, it, assert } from '../../../index.js';
import { NButton, NInputSearch, NInputText } from '../../../../index.js';

describe('NInputSearch (dom/components/inputs/NInputSearch.js)', () => {
    it('hérite de NInputText, émet search sur clic, Entrée et effacement', () => {
        const field = new NInputSearch({
            label: 'Recherche',
            value: 'alice'
        });

        assert.equal(field instanceof NInputText, true);
        assert.equal(field.hasClass('n-inputsearch'), true);
        assert.equal(field.getInputType(), 'search');
        assert.equal(field.getSearchButtonTag() instanceof NButton, true);
        assert.equal(field.getDeleteButtonTag() instanceof NButton, true);

        const searches = [];
        field.on('search', (ev) => searches.push((ev?.detail ?? ev).value));

        // Clic sur le bouton recherche
        field.getSearchButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.deepEqual(searches, ['alice']);

        // Touche Entrée
        field.setValue('bob');
        field.getInputTag().element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        assert.deepEqual(searches, ['alice', 'bob']);

        // Clic sur le bouton effacer
        field.getDeleteButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.deepEqual(searches, ['alice', 'bob', '']);
        assert.equal(field.getInputValue(), '');

        field.destroy();
        assert.equal(field.isDestroyed, true);
    });
});
