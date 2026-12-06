# NAdmin (`packages/nadmin`)

Socle d'administration générique et extensible par héritage pour les projets **NLib** (PHP + JS).

`NAdminServer` (PHP) et `NAdminWindow` (JS) sont des classes de base conçues pour être étendues par le développeur dans sa plateforme (`class MonAdmin extends NAdminServer`, `class MonAdminWindow extends NAdminWindow`) :

- **Prêt par héritage minimal** : étendez simplement `NAdminServer` et `NAdminWindow` sans rien redéfinir pour obtenir immédiatement l'explorateur de tables, le CRUD dynamique, la console SQL, l'import/export et le générateur de schéma/code.
- **Personnalisable à la carte** :
  - **PHP (`NLib\Admin\NAdminServer`, `NLib\Admin\NAdminResource`)** : redéfinissez `configureResources()`, `authenticateCredentials()`, `authenticate()`, `init()`, ou ajoutez des hooks `onBeforeSave` / `onAfterSave` / `onBeforeDelete` / `onAfterDelete`.
  - **JS (`@nlib/nadmin`)** : redéfinissez `init()` sur votre sous-classe de `NAdminWindow` et remplacez uniquement les vues souhaitées via `registerFrame(...)`.
