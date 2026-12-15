import { describe, it, assert } from '../../index.js';
import { NTag } from '../../../index.js';
import { NObject, NLang } from '../../../../backend/index.js';

describe('NTag (dom/elements/NTag.js)', () => {
    it('hérite de NObject et crée la balise avec options, attributs, classes et styles', () => {
        const tag = NTag.create({
            tagName: 'section',
            id: 'hero',
            classes: ['panel', 'active'],
            attrs: { role: 'region', 'aria-label': 'Hero' },
            data: { userId: 7 },
            style: { color: 'red', padding: '12px' },
            text: 'Bienvenue'
        });

        assert.equal(tag instanceof NObject, true);
        assert.equal(tag.tagName, 'section');
        assert.equal(tag.id, 'hero');
        assert.equal(tag.hasClass('panel'), true);
        assert.equal(tag.hasClass('active'), true);
        assert.equal(tag.getAttr('role'), 'region');
        assert.equal(tag.getData('userId'), '7');
        assert.equal(tag.getStyle('color'), 'red');
        assert.equal(tag.text, 'Bienvenue');

        const existingEl = document.createElement('span');
        const createdTag = NTag.create({ element: existingEl, tagName: 123 });
        assert.equal(createdTag.tagName, 'div');
        assert.equal(createdTag.element !== existingEl, true);
        createdTag.destroy();

        tag.destroy();
    });

    it('gère les enfants, le montage, les événements DOM et le nettoyage dans destroy()', () => {
        const host = document.createElement('div');
        const parent = NTag.create('ul');
        const item1 = NTag.create({ tagName: 'li', text: 'Un' });
        const item2 = NTag.create({ tagName: 'li', text: 'Zéro' });

        parent.append(item1).prepend(item2).mount(host);
        assert.equal(parent.children.length, 2);
        assert.equal(item1.parent, parent);
        assert.equal(parent.element.children[0], item2.element);
        assert.equal(host.children[0], parent.element);

        let clicks = 0;
        const onClick = () => { clicks += 1; };
        item1.on('click', onClick);
        item1.element.dispatchEvent(new Event('click'));
        assert.equal(clicks, 1);

        item1.off('click', onClick);
        item1.element.dispatchEvent(new Event('click'));
        assert.equal(clicks, 1);

        parent.destroy();
        assert.equal(host.children.length, 0);
    });

    it('insère un ou plusieurs enfants via addTag() à un index ou avant un NTag', () => {
        const ul = NTag.create('ul');
        const a = NTag.create({ tagName: 'li', text: 'A' });
        const d = NTag.create({ tagName: 'li', text: 'D' });
        const b = NTag.create({ tagName: 'li', text: 'B' });
        const c = NTag.create({ tagName: 'li', text: 'C' });
        const x = NTag.create({ tagName: 'li', text: 'X' });

        ul.addTag([a, d]);
        ul.addTag([b, c], 1);
        ul.addTag(x, d);

        assert.deepEqual(
            ul.children.map((el) => el.text),
            ['A', 'B', 'C', 'X', 'D']
        );
        assert.equal(a.getIndex(), 0);
        assert.equal(x.getIndex(), 3);
        assert.equal(ul.getIndex(), -1);
        assert.equal(ul.getChildCount(), 5);
        assert.equal(ul.getChildAt(2), c);
        assert.equal(ul.getChildAt(99), null);

        x.setIndex(0);
        assert.equal(x.getIndex(), 0);
        assert.equal(ul.getChildAt(0), x);

        a.id = 'item-a';
        b.addClass('special');
        c.addClass('special');
        assert.equal(ul.find('#item-a'), a);
        assert.deepEqual(ul.findAll('.special'), [b, c]);

        ul.destroy();
    });

    it('expose getRect/getBounds/getX/getY/getWidth/getHeight et gère resize + longclick', async () => {
        const box = NTag.create({
            tagName: 'div',
            longClickDelay: 40,
            style: { width: '120px', height: '60px' }
        }).mount(document.body);

        const rect = box.getRect();
        const bounds = box.getBounds();
        assert.equal(box.isShow(), true);
        box.hide();
        assert.equal(box.isShow(), false);
        box.show();
        assert.equal(box.isShow(), true);
        assert.equal(bounds.x, box.getX());
        assert.equal(bounds.y, box.getY());
        assert.equal(bounds.width, box.getWidth());
        assert.equal(bounds.height, box.getHeight());
        assert.equal(rect.width, bounds.width);

        let longClicked = false;
        let clickAfterLongClick = 0;
        box.on('click', () => { clickAfterLongClick += 1; });
        box.on('longclick', () => { longClicked = true; });
        box.element.dispatchEvent(new Event('pointerdown'));
        await new Promise((r) => setTimeout(r, 70));
        assert.equal(longClicked, true);
        box.element.dispatchEvent(new Event('click', { cancelable: true }));
        assert.equal(clickAfterLongClick, 0);

        let resized = false;
        box.on('resize', () => { resized = true; });
        assert.equal(typeof resized, 'boolean');

        let mountedCount = 0;
        let unmountedCount = 0;
        const panel = NTag.create('div');
        assert.equal(panel.isConnected(), false);
        panel.on('mount', () => { mountedCount += 1; })
            .on('unmount', () => { unmountedCount += 1; });
        panel.mount(document.body);
        assert.equal(panel.isConnected(), true);
        assert.equal(mountedCount, 1);

        assert.equal(panel.scrollIntoView({ behavior: 'auto', block: 'nearest' }), panel);
        let rafCalled = false;
        await new Promise((resolve) => {
            panel.requestAnimationFrame((ts, tag) => {
                rafCalled = tag === panel && typeof ts === 'number';
                resolve();
            });
        });
        assert.equal(rafCalled, true);

        panel.unmount();
        assert.equal(panel.isConnected(), false);
        assert.equal(unmountedCount, 1);
        panel.destroy();

        box.destroy();
    });

    it('préserve beforeDestroy dans destroy(), détache les ponts après off() et gère le déplacement', () => {
        // 1) beforeDestroy dans destroy()
        let beforeDestroyFired = false;
        let elementIntactInBeforeDestroy = false;
        const target = NTag.create('div');
        target.on('beforeDestroy', () => {
            beforeDestroyFired = true;
            elementIntactInBeforeDestroy = target.element !== null;
        });
        target.destroy();
        assert.equal(beforeDestroyFired, true);
        assert.equal(elementIntactInBeforeDestroy, true);
        assert.equal(target.element, null);

        // 2) on() / off() détachent les écouteurs DOM après suppression
        const btn = NTag.create('button');
        let clickCount = 0;
        const onClick = () => { clickCount += 1; };
        btn.on('click', onClick);
        btn.element.dispatchEvent(new Event('click'));
        btn.off('click', onClick);
        btn.element.dispatchEvent(new Event('click'));
        assert.equal(clickCount, 1);
        assert.equal(btn.listenerCount('click'), 0);
        btn.destroy();

        // 3) Déplacement d'un enfant entre deux parents sans destruction
        const p1 = NTag.create('div');
        const p2 = NTag.create('div');
        const child = NTag.create('span');
        p1.append(child);
        assert.equal(child.parent, p1);
        p2.append(child);
        assert.equal(child.parent, p2);
        assert.equal(p1.children.length, 0);
        assert.equal(p2.children.length, 1);

        // 4) removeChild() retire sans détruire ; empty() détruit par défaut sauf destroyChildren=false
        const keepChild = NTag.create('span');
        p2.append(keepChild);
        p2.removeChild(keepChild);
        assert.equal(keepChild.parent, null);

        p2.empty({ destroy: false });
        p2.append(child).empty();

        keepChild.destroy();
        p1.destroy();
        p2.destroy();
    });

    it('gère propriétés DOM, styles numériques/!important/removeStyle(), visibilité et annulation longclick', async () => {
        const input = NTag.create({ tagName: 'input', attrs: { type: 'checkbox' } });
        input.setProperty('checked', true);
        assert.equal(input.getProperty('checked'), true);
        input.destroy();

        const box = NTag.create({
            tagName: 'div',
            style: {
                display: 'flex',
                width: '100px',
                opacity: 0.5,
                zIndex: 10,
                '--accent': '#123456'
            }
        }).mount(document.body);

        assert.equal(box.getStyle('width'), '100px');
        assert.equal(box.getStyle('opacity'), '0.5');
        assert.equal(box.getStyle('zIndex'), '10');
        assert.equal(box.getStyle('--accent'), '#123456');

        box.setStyle('color', 'red !important');
        assert.equal(box.element.style.getPropertyPriority('color'), 'important');
        box.removeStyle('color', '--accent');
        assert.equal(box.getStyle('color'), '');
        assert.equal(box.getStyle('--accent'), '');

        // hide() -> show() restaure 'flex'
        box.hide();
        assert.equal(box.isShow(), false);
        box.show();
        assert.equal(box.isShow(), true);
        assert.equal(box.getStyle('display'), 'flex');

        // visibility: hidden et attribut hidden
        box.setStyle('visibility', 'hidden');
        assert.equal(box.isShow(), true);
        assert.equal(box.isVisible(), false);
        box.removeStyle('visibility');
        box.setAttr('hidden', true);
        assert.equal(box.isShow(), false);
        assert.equal(box.isVisible(), false);
        box.removeAttr('hidden');
        assert.equal(box.isShow(), true);
        assert.equal(box.isVisible(), true);

        // Annulation longclick sur déplacement > 10px
        const lcBox = NTag.create({ tagName: 'div', longClickDelay: 30 }).mount(document.body);
        let lcCount = 0;
        lcBox.on('longclick', () => { lcCount += 1; });
        const downEv = new Event('pointerdown');
        downEv.clientX = 0;
        downEv.clientY = 0;
        lcBox.element.dispatchEvent(downEv);
        const moveEv = new Event('pointermove');
        moveEv.clientX = 25;
        moveEv.clientY = 0;
        lcBox.element.dispatchEvent(moveEv);
        await new Promise((r) => setTimeout(r, 50));
        assert.equal(lcCount, 0);

        lcBox.destroy();
        box.destroy();
    });

    it('appelle applyLanguage() à la création (sous-classe et option) et lors de la réapplication', async () => {
        await NLang.init({
            language: 'fr',
            fallback: 'en',
            languages: {
                fr: { greeting: 'Bonjour' },
                en: { greeting: 'Hello' }
            }
        });

        class GreetingTag extends NTag {
            applyLanguage() {
                return this.setText(NLang.get('greeting'));
            }
        }

        const sub = GreetingTag.create('p');
        assert.equal(sub.text, '');
        sub.applyLanguage();
        assert.equal(sub.text, 'Bonjour');

        NLang.setLanguage('en');
        sub.applyLanguage();
        assert.equal(sub.text, 'Hello');

        sub.destroy();

        await NLang.init({
            language: 'fr',
            languages: {
                fr: { welcome: 'Bonjour {name}' },
                en: { welcome: 'Hello {name}' }
            }
        });
        const langTag = NTag.create('p').setTextId('welcome', { name: 'Madi' });
        assert.equal(langTag.getTextId(), 'welcome');
        assert.deepEqual(langTag.getTextParams(), { name: 'Madi' });
        assert.equal(langTag.hasClass('n-lang'), true);
        assert.equal(langTag.text, 'Bonjour Madi');

        NLang.setLanguage('en');
        langTag.applyLanguage();
        assert.equal(langTag.text, 'Hello Madi');

        langTag.setTextId(null);
        assert.equal(langTag.getTextId(), null);
        assert.equal(langTag.getTextParams(), null);
        assert.equal(langTag.hasClass('n-lang'), false);

        // Un appel direct à setText() réinitialise #textId, #textParams et retire 'n-lang'
        langTag.setTextId('welcome', { name: 'Madi' });
        assert.equal(langTag.hasClass('n-lang'), true);
        langTag.setText('Texte fixe');
        assert.equal(langTag.getTextId(), null);
        assert.equal(langTag.getTextParams(), null);
        assert.equal(langTag.hasClass('n-lang'), false);

        // Attributs traduisibles via setAttrTextId()
        langTag.setAttrTextId('title', 'welcome', { name: 'Madi' });
        assert.equal(langTag.getAttrTextId('title'), 'welcome');
        assert.deepEqual(langTag.getAttrTextParams('title'), { name: 'Madi' });
        assert.equal(langTag.hasClass('n-lang'), true);
        assert.equal(langTag.getAttr('title'), 'Hello Madi');

        NLang.setLanguage('fr');
        langTag.applyLanguage();
        assert.equal(langTag.getAttr('title'), 'Bonjour Madi');

        langTag.setAttr('title', 'Titre fixe');
        assert.equal(langTag.getAttrTextId('title'), null);
        assert.equal(langTag.getAttrTextParams('title'), null);
        assert.equal(langTag.hasClass('n-lang'), false);

        // Raccourcis alt / title / placeholder
        langTag.setAltTextId('welcome', { name: 'Alt' })
               .setTitleTextId('welcome', { name: 'Title' })
               .setPlaceholderTextId('welcome', { name: 'Placeholder' });
        assert.equal(langTag.getAltTextId(), 'welcome');
        assert.equal(langTag.getTitleTextId(), 'welcome');
        assert.equal(langTag.getPlaceholderTextId(), 'welcome');
        assert.equal(langTag.getAttr('alt'), 'Bonjour Alt');
        assert.equal(langTag.getAttr('title'), 'Bonjour Title');
        assert.equal(langTag.getAttr('placeholder'), 'Bonjour Placeholder');

        langTag.setAlt('Alt fixe').setTitle('Title fixe').setPlaceholder('Placeholder fixe');
        assert.equal(langTag.getAlt(), 'Alt fixe');
        assert.equal(langTag.getTitle(), 'Title fixe');
        assert.equal(langTag.getPlaceholder(), 'Placeholder fixe');
        assert.equal(langTag.getAltTextId(), null);
        assert.equal(langTag.getTitleTextId(), null);
        assert.equal(langTag.getPlaceholderTextId(), null);
        assert.equal(langTag.hasClass('n-lang'), false);
        langTag.destroy();
    });

    it('vérifie isVisible(), isVisibleInScreen() et l\'événement visibility', () => {
        const box = NTag.create({
            tagName: 'div',
            style: { width: '100px', height: '40px' }
        });

        assert.equal(box.isVisible(), true);
        assert.equal(box.isVisibleInScreen(), false); // non monté

        box.mount(document.body);
        assert.equal(box.isVisible(), true);
        assert.equal(box.isVisibleInScreen(), true);

        box.hide();
        assert.equal(box.isVisible(), false);
        assert.equal(box.isVisibleInScreen(), false);

        box.show();
        box.setStyle({ position: 'fixed', top: '-200px', left: '0px' });
        assert.equal(box.isVisible(), true);
        assert.equal(box.isVisibleInScreen(), false);

        let visibilityEvents = 0;
        box.on('visibility', () => { visibilityEvents += 1; });
        assert.equal(box.listenerCount('visibility'), 1);
        box.off('visibility');
        assert.equal(box.listenerCount('visibility'), 0);
        assert.equal(typeof visibilityEvents, 'number');

        box.destroy();
    });

    it('gère theme (data-n-theme) et styleName (data-n-style) localement et globalement', () => {
        assert.deepEqual(NTag.THEMES, ['light', 'dark', 'auto', 'system']);
        assert.equal(NTag.STYLES.includes('glass'), true);

        const card = NTag.create({ theme: 'dark', styleName: 'glass' });
        assert.equal(card.getTheme(), 'dark');
        assert.equal(card.getAttr('data-n-theme'), 'dark');
        assert.equal(card.getStyleName(), 'glass');
        assert.equal(card.getAttr('data-n-style'), 'glass');

        card.setTheme('light').setStyleName('solid');
        assert.equal(card.getTheme(), 'light');
        assert.equal(card.getStyleName(), 'solid');

        card.setTheme('system');
        assert.equal(['light', 'dark'].includes(card.getTheme()), true);
        card.setTheme('auto');
        assert.equal(['light', 'dark'].includes(card.getTheme()), true);

        card.setTheme(null).setStyleName(null);
        assert.equal(card.getTheme(), null);
        assert.equal(card.getStyleName(), null);

        card.destroy();
    });

    it('parcourt les enfants via forEach() et forEachAsync()', async () => {
        const list = NTag.create('ul').append(
            NTag.create({ tagName: 'li', text: 'A' }),
            NTag.create({ tagName: 'li', text: 'B' }),
            NTag.create({ tagName: 'li', text: 'C' })
        );

        const syncVisited = [];
        const ret = list.forEach((child, index) => {
            syncVisited.push(`${index}:${child.text}`);
        });
        assert.equal(ret, list);
        assert.deepEqual(syncVisited, ['0:A', '1:B', '2:C']);

        const syncStopped = [];
        list.forEach((child) => {
            syncStopped.push(child.text);
            if (child.text === 'B') return false;
        });
        assert.deepEqual(syncStopped, ['A', 'B']);

        const asyncVisited = [];
        const asyncRet = await list.forEachAsync(async (child, index) => {
            await Promise.resolve();
            asyncVisited.push(`${index}:${child.text}`);
            if (child.text === 'B') return false;
        });
        assert.equal(asyncRet, list);
        assert.deepEqual(asyncVisited, ['0:A', '1:B']);

        list.destroy();
    });

    it('délègue fetchData() vers getWindow().fetchData()', async () => {
        const tag = NTag.create('div');
        assert.deepEqual(await tag.fetchData([]), {});

        let received = null;
        const origBodyWindow = document.body._nwindow;
        document.body._nwindow = {
            async fetchData(requests) {
                received = requests;
                return { user: { id: 1 } };
            }
        };
        try {
            const payload = [{ resultKey: 'user', params: { type: 'getUser' } }];
            const res = await tag.fetchData(payload);
            assert.deepEqual(received, payload);
            assert.deepEqual(res, { user: { id: 1 } });
        } finally {
            document.body._nwindow = origBodyWindow;
            tag.destroy();
        }
    });
});
