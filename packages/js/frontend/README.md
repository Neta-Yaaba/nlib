# @nlib/js-frontend

Moteur d'interface **100 % JavaScript** de NLib, basé sur `@nlib/js-backend` (`NObject`, `NEvent`, `NUtil`, `NLang`).

## Structure

```text
frontend/
├── dom/
│   ├── NWindow.js
│   ├── elements/
│   │   ├── NTag.js
│   │   ├── NImage.js
│   │   ├── NMedia.js
│   │   ├── NVideo.js
│   │   ├── NAudio.js
│   │   ├── NButton.js
│   │   └── NInput.js
│   └── components/
│       ├── frames/
│       │   ├── NFrame.js
│       │   ├── NDialog.js
│       │   ├── NAlert.js
│       │   ├── NSignatureDialog.js
│       │   ├── NDateTimePicker.js
│       │   ├── NImageEditorDialog.js
│       │   ├── NExplorerFrame.js
│       │   └── NExplorerItemFrame.js
│       ├── inputs/
│       │   ├── NInput.js
│       │   ├── NInputText.js
│       │   ├── NInputNumber.js
│       │   ├── NInputSelect.js
│       │   ├── NInputUnit.js
│       │   ├── NInputSearch.js
│       │   ├── NInputPassword.js
│       │   ├── NInputChecks.js
│       │   ├── NInputFiles.js
│       │   ├── NInputAmount.js
│       │   ├── NInputDateTime.js
│       │   ├── NInputRadio.js
│       │   ├── NInputSelectDateTime.js
│       │   ├── NInputImage.js
│       │   ├── NInputTextArea.js
│       │   ├── NInputVideo.js
│       │   ├── NInputSignature.js
│       │   ├── NInputPhone.js
│       │   ├── NInputTextFormatted.js
│       │   └── NInputColor.js
│       ├── items/
│       │   ├── NItem.js
│       │   ├── NOption.js
│       │   ├── NCheckOption.js
│       │   ├── NRadioOption.js
│       │   ├── NFileOption.js
│       │   ├── NExplorerItem.js
│       │   └── NExplorerItemDetail.js
│       └── panels/
│           ├── NToast.js
│           ├── NPopup.js
│           ├── NPanel.js
│           ├── NDetail.js
│           ├── NProgress.js
│           ├── NColorPanel.js
│           ├── NSignaturePad.js
│           ├── NDateTimePanel.js
│           ├── NImageEditor.js
│           └── NDataList.js
├── styles/
├── tests/
├── index.js
├── index.d.ts
└── package.json
```

## Convention des classes CSS NLib

Toutes les classes CSS générées par les composants NLib suivent une convention uniforme inspirée de BEM avec le préfixe **`n-`** :

| Niveau | Syntaxe | Rôle | Exemple |
| :--- | :--- | :--- | :--- |
| **Bloc (racine)** | `n-<composant>` | Classe racine dérivée du nom de la classe (sans le `N`, en `kebab-case`) | `n-button`, `n-image`, `n-video`, `n-audio` |
| **Élément interne** | `n-<composant>__<partie>` | Sous-élément interne créé par le composant | `n-button__icon`, `n-button__text`, `n-button__spinner` |
| **Modificateur / État** | `n-<composant>--<etat>` | État ou option structurelle du composant | `n-button--disabled`, `n-button--loading`, `n-button--icon-only`, `n-button--icon-left` |

### Classes par composant

- **`NTag`** : classe de base générique sans classe CSS imposée par défaut (ajoute `n-lang` uniquement lorsqu'une clé `NLang` est associée via `setTextId()` ou `setAttrTextId()`).
- **`NImage`** : `n-image`
- **`NMedia`** : classe de base commune à `NVideo` et `NAudio` (`tagName: 'audio' | 'video'`, sans classe CSS propre).
- **`NVideo`** : `n-video`
- **`NAudio`** : `n-audio`
- **`NButton`** :
  - Racine : `n-button`
  - Enfants internes : `n-button__icon`, `n-button__text`, `n-button__spinner`
  - États / positions : `n-button--disabled`, `n-button--loading`, `n-button--icon-only`, `n-button--icon-left`, `n-button--icon-right`, `n-button--icon-top`, `n-button--icon-bottom`
- **`NInput`** :
  - Racine : `n-input`
  - États : `n-input--disabled`, `n-input--readonly`, `n-input--invalid`
- **`NInputTextFormatted`** :
  - Racine : `n-inputtextformatted`
  - Enfants internes : `n-inputtextformatted__editor`, `n-inputtextformatted__divider`, `n-inputtextformatted__toolbar`, `n-inputtextformatted__toolbar-left`, `n-inputtextformatted__tool-btn` (`n-inputtextformatted__tool-btn--active`), `n-inputtextformatted__separator`, `n-inputtextformatted__link-dialog`, `n-inputtextformatted__align-popup`
- **`NWindow`** :
  - Racine (`document.body`) : `n-window`
  - Enfants internes : `n-window__container`, `n-window__pull` (`n-window__pull--ready`, `n-window__pull--refreshing`)
- **`NItem`** : `n-item` (`n-item--selected`, `n-item--loading`, `n-item--disabled`) — élément de liste de base gérant identifiant métier (`itemId`, `primaryKey`), données (`setData`, `updateData`, `requestData`, `displayData`), correspondance (`matchesData`), traduction (`applyLanguage`) et synchronisation journal (`journalFilters`, `getJournalId`, `onNewJournal`).
- **`NOption`** : `n-option` (`n-option__media`, `n-option__image`, `n-option__content`, `n-option__title`, `n-option__text`)
- **`NCheckOption`** : `n-checkoption` (`n-checkoption__control`, `n-checkoption__checkbox`)
- **`NRadioOption`** : `n-radiooption` (`n-radiooption__control`, `n-radiooption__radio`)
- **`NFileOption`** : `n-fileoption` (`n-fileoption__actions`, `n-fileoption__menu-button`, `n-fileoption__popup`, `n-fileoption__popup-button`, `n-fileoption__popup-button--danger`)
- **`NExplorerItem`** :
  - Racine : `n-exploreritem` (alias hérité `n-exploreritempanel`)
  - Enfants internes : `n-exploreritem__check`, `n-exploreritem__thumb`, `n-exploreritem__content`, `n-exploreritem__title`, `n-exploreritem__description`, `n-exploreritem__badges`, `n-exploreritem__badge`, `n-exploreritem__meta`, `n-exploreritem__details`, `n-exploreritem__detail`, `n-exploreritem__actions`, `n-exploreritem__action`
- **`NExplorerItemDetail`** :
  - Racine : `n-exploreritemdetail`
  - Enfants internes : `n-exploreritemdetail__sections`, `n-exploreritemdetail__empty`, `n-exploreritemdetail__section`, `n-exploreritemdetail__section-title`, `n-exploreritemdetail__section-body`, `n-exploreritemdetail__row`, `n-exploreritemdetail__label`, `n-exploreritemdetail__value`, `n-exploreritemdetail__detail`, `n-exploreritemdetail__link`, `n-exploreritemdetail__links`, `n-exploreritemdetail__image`, `n-exploreritemdetail__images`, `n-exploreritemdetail__video`
- **`NFrame`** :
  - Racine : `n-frame`
  - États / enfants : `n-frame--overlay`, `n-frame__alert`, `n-frame__alert-icon`, `n-frame__alert-text`
- **`NDialog`** :
  - Racine : `n-dialog` (`n-dialog--size-max`, `n-dialog--modal`)
  - Enfants internes : `n-dialog__panel`, `n-dialog__header`, `n-dialog__header-back`, `n-dialog__header-title`, `n-dialog__body`, `n-dialog__footer`, `n-dialog__footer-back`, `n-dialog__footer-title`
- **`NAlert`** :
  - Racine : `n-alert` (`n-alert--info`, `n-alert--warning`, `n-alert--error`, `n-alert--success`)
  - Enfants internes : `n-alert__message`, `n-alert__actions`, `n-alert__btn`, `n-alert__btn--yes`, `n-alert__btn--no`
- **`NSignatureDialog`** : `n-signaturedialog` (embarque `NSignaturePad` dans `NDialog`)
- **`NDateTimePicker`** : `n-datetimepicker` (`n-datetimepicker__container`, `n-datetimepicker__panel`, `n-datetimepicker__actions`, `n-datetimepicker__btn--define`, `n-datetimepicker__btn--cancel`)
- **`NImageEditorDialog`** : `n-imageeditordialog` (embarque `NImageEditor` dans `NDialog`)
- **`NExplorerFrame`** :
  - Racine : `n-explorerframe`
  - Enfants internes : `n-explorerframe__wrapper`, `n-explorerframe__header`, `n-explorerframe__title-group`, `n-explorerframe__title`, `n-explorerframe__count`, `n-explorerframe__toolbar`, `n-explorerframe__search`, `n-explorerframe__views`, `n-explorerframe__view-btn` (`n-explorerframe__view-btn--active`), `n-explorerframe__panel` (`n-explorerframe__panel--list`, `n-explorerframe__panel--details`, `n-explorerframe__panel--icons`, `n-explorerframe__panel--grid`), `n-explorerframe__sort-btn`, `n-explorerframe__sort-popup`, `n-explorerframe__filter-btn`, `n-explorerframe__filter-popup`, `n-explorerframe__popup-item`
- **`NExplorerItemFrame`** :
  - Racine : `n-exploreritemframe`
  - Enfants internes : `n-exploreritemframe__wrapper`, `n-exploreritemframe__header`, `n-exploreritemframe__back-btn`, `n-exploreritemframe__title`, `n-exploreritemframe__nav`, `n-exploreritemframe__prev-btn`, `n-exploreritemframe__next-btn`, `n-exploreritemframe__detail`
- **`NToast`** :
  - Racine : `n-toast`
  - Variantes / positions : `n-toast--info`, `n-toast--success`, `n-toast--warning`, `n-toast--error`, `n-toast--top`, `n-toast--bottom`
- **`NPopup`** :
  - Racine : `n-popup`
  - État : `n-popup--visible`
- **`NPanel`** :
  - Racine : `n-panel` (`n-panel--loading`)
  - Enfants internes : `n-panel__item`
- **`NDetail`** :
  - Racine : `n-detail` (`n-detail--line`, `n-detail--line-double`, `n-detail--line-equal`, `n-detail--auto`)
  - Enfants internes : `n-detail__title`, `n-detail__value`
- **`NProgress`** :
  - Racine : `n-progress` (`n-progress--fixed`)
  - Enfants internes : `n-progress__box`, `n-progress__text`, `n-progress__track`, `n-progress__bar` (`n-progress__bar--indeterminate`)
- **`NColorPanel`** :
  - Racine : `n-colorpanel`
  - Enfants internes : `n-colorpanel__root`, `n-colorpanel__presets`, `n-colorpanel__preset`, `n-colorpanel__picker-row`, `n-colorpanel__satval-area`, `n-colorpanel__satval-layer`, `n-colorpanel__hue-slider`, `n-colorpanel__pointer`, `n-colorpanel__bottom-row`, `n-colorpanel__preview`, `n-colorpanel__hex-wrapper`, `n-colorpanel__hex-input`
- **`NSignaturePad`** :
  - Racine : `n-signaturepad`
  - Enfants internes : `n-signaturepad__tabs`, `n-signaturepad__tab`, `n-signaturepad__body`, `n-signaturepad__view`, `n-signaturepad__canvas`, `n-signaturepad__type-input`, `n-signaturepad__upload-preview`, `n-signaturepad__footer`, `n-signaturepad__colors`, `n-signaturepad__font-dropdown`, `n-signaturepad__btn-confirm`
- **`NDateTimePanel`** :
  - Racine : `n-datetimepanel` (`n-datetimepanel--date`, `n-datetimepanel--time`, `n-datetimepanel--datetime`)
  - Enfants internes : `n-datetimepanel__date`, `n-datetimepanel__date-header`, `n-datetimepanel__date-grid`, `n-datetimepanel__time`, `n-datetimepanel__time-header`, `n-datetimepanel__time-grid`, `n-datetimepanel__cell`
- **`NImageEditor`** :
  - Racine : `n-imageeditor`
  - Enfants internes : `n-imageeditor__card`, `n-imageeditor__viewport`, `n-imageeditor__canvas`, `n-imageeditor__crop-box`, `n-imageeditor__grid`, `n-imageeditor__controls`, `n-imageeditor__slider-zoom`, `n-imageeditor__footer`, `n-imageeditor__btn-confirm`
- **`NDataList`** :
  - Racine : `n-datalist`
  - Enfants internes : `n-datalist__panel`

## Importation

```js
import {
    NTag,
    NImage,
    NMedia,
    NVideo,
    NAudio,
    NButton,
    NInput,
    NItem,
    NFrame,
    NToast,
    NProgress,
    NWindow
} from '@nlib/js-frontend';
```

## Démarrage avec `NWindow`

```js
const app = new NWindow({
    theme: 'auto',
    styleName: 'glass',
    config: {
        baseUrl: 'https://api.example.com',
        name: 'MonApp',
        version: 1,
        logDir: 'logs',
        uploadDir: 'uploads',
        uploadUrl: 'https://cdn.example.com/uploads'
    },
    serviceWorker: { entryPoint: '/sw.js', precache: ['/index.html'] },
    worker: { url: '/worker.js', type: 'module' },
    language: { language: 'fr', availableLanguages: ['fr', 'en'] },
    service: { url: 'https://api.example.com/events', driver: 'sse' }
});

app.on('newJournal', ({ journal, id }) => {
    console.log('Journal synchronisé :', id, journal);
});
```

## Principes

- `dom/` crée et gère les éléments DOM (`NTag` et ses sous-classes) ; les classes CSS normalisées permettent aux utilisateurs de styler chaque composant de manière prévisible.
- Les styles structurels (`styles/base/`) utilisent des sélecteurs simples (`.n-*`) dans `@layer nlib.base`, et l'arborescence de `styles/base/` reflète exactement celle de `dom/`.
- Les variantes de style (`styles/default/`, `styles/glass/`, `styles/solid/`, etc.) redéfinissent les variables `--n-*` de `styles/core/variables.css` et ciblent les composants avec `:where([data-n-style="..."] .n-*, .n-*[data-n-style="..."])` dans `@layer nlib.style` pour conserver une spécificité minimale et uniforme.
- Dépend de `@nlib/js-backend` (`NObject`, `NEvent`, `NUtil`, `NLang`). Le backend n'importe jamais le frontend.

## Licence

MIT
