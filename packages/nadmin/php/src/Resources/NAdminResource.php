<?php

namespace NLib\Admin\Resources;

use NLib\Utils\NStr;

/**
 * Descripteur personnalisable d'une table administrée dans `NAdminServer`.
 *
 * Permet de configurer le libellé affiché, le masquage, le mode lecture seule,
 * les colonnes visibles/masquées, les libellés et types d'entrée par champ,
 * ainsi que des hooks métier (`beforeSave`, `afterSave`, `beforeDelete`, `afterDelete`).
 *
 * @example
 * $usersResource = (new NAdminResource('users'))
 *     ->setLabel('Utilisateurs')
 *     ->setHiddenFields(['password_hash'])
 *     ->setSearchableFields(['name', 'email']);
 *
 * @example
 * $ordersResource = (new NAdminResource('orders'))
 *     ->setReadOnly(true)
 *     ->setFieldMeta('status', ['input' => 'select', 'options' => ['pending', 'paid']]);
 */
class NAdminResource
{
    private string $table;
    private string $label;
    private bool $hidden = false;
    private bool $readOnly = false;

    /**
     * @var array<int, string>
     */
    private array $hiddenFields = [];

    /**
     * @var array<int, string>
     */
    private array $searchableFields = [];

    /**
     * @var array<string, array<string, mixed>>
     */
    private array $fieldsMeta = [];

    /**
     * @var callable|null
     */
    private $beforeSave = null;

    /**
     * @var callable|null
     */
    private $afterSave = null;

    /**
     * @var callable|null
     */
    private $beforeDelete = null;

    /**
     * @var callable|null
     */
    private $afterDelete = null;

    /**
     * Initialise une ressource de table NAdmin.
     *
     * @param string $table Nom de la table SQL.
     * @param array<string, mixed> $options Options (`label`, `hidden`, `readOnly`, `hiddenFields`, `searchableFields`, `fields`).
     *
     * @example
     * $res = new NAdminResource('users', ['label' => 'Utilisateurs', 'hiddenFields' => ['password']]);
     *
     * @example
     * $res = new NAdminResource('logs', ['readOnly' => true]);
     */
    public function __construct(string $table, array $options = [])
    {
        $this->table = NStr::trim($table);
        $this->label = isset($options['label']) && is_string($options['label']) && NStr::trim($options['label']) !== ''
            ? NStr::trim($options['label'])
            : $this->table;

        if (isset($options['hidden'])) {
            $this->hidden = (bool) $options['hidden'];
        }
        if (isset($options['readOnly'])) {
            $this->readOnly = (bool) $options['readOnly'];
        }
        if (isset($options['hiddenFields']) && is_array($options['hiddenFields'])) {
            $this->hiddenFields = array_values(array_map('strval', $options['hiddenFields']));
        }
        if (isset($options['searchableFields']) && is_array($options['searchableFields'])) {
            $this->searchableFields = array_values(array_map('strval', $options['searchableFields']));
        }
        if (isset($options['fields']) && is_array($options['fields'])) {
            $this->fieldsMeta = $options['fields'];
        }
    }

    /**
     * Retourne le nom de la table associée.
     *
     * @return string Nom de la table.
     *
     * @example
     * $table = $res->getTable();
     *
     * @example
     * $res = new NAdminResource('products');
     * $table = $res->getTable(); // 'products'
     */
    public function getTable(): string
    {
        return $this->table;
    }

    /**
     * Retourne le libellé affiché dans l'interface d'administration.
     *
     * @return string Libellé de la ressource.
     *
     * @example
     * $label = $res->getLabel();
     *
     * @example
     * $res->setLabel('Commandes');
     * $label = $res->getLabel(); // 'Commandes'
     */
    public function getLabel(): string
    {
        return $this->label;
    }

    /**
     * Définit le libellé affiché pour cette table.
     *
     * @param string $label Libellé lisible.
     * @return self Instance courante.
     *
     * @example
     * $res->setLabel('Utilisateurs');
     *
     * @example
     * $res->setLabel('Articles')->setReadOnly(false);
     */
    public function setLabel(string $label): self
    {
        $clean = NStr::trim($label);
        if ($clean !== '') {
            $this->label = $clean;
        }
        return $this;
    }

    /**
     * Indique si cette table est masquée dans l'explorateur NAdmin.
     *
     * @return bool `true` si masquée, sinon `false`.
     *
     * @example
     * $hidden = $res->isHidden();
     *
     * @example
     * $res->setHidden(true);
     */
    public function isHidden(): bool
    {
        return $this->hidden;
    }

    /**
     * Masque ou affiche la table dans l'explorateur NAdmin.
     *
     * @param bool $hidden `true` pour masquer.
     * @return self Instance courante.
     *
     * @example
     * $res->setHidden(true);
     *
     * @example
     * $res->setHidden(false);
     */
    public function setHidden(bool $hidden = true): self
    {
        $this->hidden = $hidden;
        return $this;
    }

    /**
     * Indique si la table est en lecture seule (création/modification/suppression désactivées).
     *
     * @return bool `true` si lecture seule, sinon `false`.
     *
     * @example
     * $ro = $res->isReadOnly();
     *
     * @example
     * $res->setReadOnly(true);
     */
    public function isReadOnly(): bool
    {
        return $this->readOnly;
    }

    /**
     * Active ou désactive le mode lecture seule sur cette table.
     *
     * @param bool $readOnly `true` pour lecture seule.
     * @return self Instance courante.
     *
     * @example
     * $res->setReadOnly(true);
     *
     * @example
     * $res->setReadOnly(false);
     */
    public function setReadOnly(bool $readOnly = true): self
    {
        $this->readOnly = $readOnly;
        return $this;
    }

    /**
     * Définit la liste des colonnes masquées dans les formulaires et tableaux.
     *
     * @param array<int, string> $fields Noms des colonnes.
     * @return self Instance courante.
     *
     * @example
     * $res->setHiddenFields(['password_hash', 'secret_token']);
     *
     * @example
     * $res->setHiddenFields([]);
     */
    public function setHiddenFields(array $fields): self
    {
        $this->hiddenFields = array_values(array_map('strval', $fields));
        return $this;
    }

    /**
     * Retourne la liste des colonnes masquées.
     *
     * @return array<int, string> Colonnes masquées.
     *
     * @example
     * $hidden = $res->getHiddenFields();
     *
     * @example
     * $isHidden = in_array('password', $res->getHiddenFields(), true);
     */
    public function getHiddenFields(): array
    {
        return $this->hiddenFields;
    }

    /**
     * Définit les colonnes utilisées pour la recherche rapide.
     *
     * @param array<int, string> $fields Noms des colonnes recherchables.
     * @return self Instance courante.
     *
     * @example
     * $res->setSearchableFields(['name', 'email']);
     *
     * @example
     * $res->setSearchableFields(['code', 'title']);
     */
    public function setSearchableFields(array $fields): self
    {
        $this->searchableFields = array_values(array_map('strval', $fields));
        return $this;
    }

    /**
     * Retourne la liste des colonnes recherchables.
     *
     * @return array<int, string> Colonnes recherchables.
     *
     * @example
     * $cols = $res->getSearchableFields();
     *
     * @example
     * if ($res->getSearchableFields() !== []) { $hasSearch = true; }
     */
    public function getSearchableFields(): array
    {
        return $this->searchableFields;
    }

    /**
     * Définit les métadonnées d'interface ou de validation pour un champ donné.
     *
     * @param string $field Nom de la colonne.
     * @param array<string, mixed> $meta Métadonnées (`label`, `input`, `options`, `readOnly`, `hidden`).
     * @return self Instance courante.
     *
     * @example
     * $res->setFieldMeta('status', ['label' => 'Statut', 'input' => 'select', 'options' => ['draft', 'published']]);
     *
     * @example
     * $res->setFieldMeta('bio', ['input' => 'textarea']);
     */
    public function setFieldMeta(string $field, array $meta): self
    {
        $clean = NStr::trim($field);
        if ($clean !== '') {
            $this->fieldsMeta[$clean] = $meta;
        }
        return $this;
    }

    /**
     * Retourne les métadonnées personnalisées des champs.
     *
     * @return array<string, array<string, mixed>> Métadonnées indexées par nom de colonne.
     *
     * @example
     * $meta = $res->getFieldsMeta();
     *
     * @example
     * $statusMeta = $res->getFieldsMeta()['status'] ?? [];
     */
    public function getFieldsMeta(): array
    {
        return $this->fieldsMeta;
    }

    /**
     * Enregistre un hook exécuté avant `insert` ou `update` (`fn(array $data, bool $isCreate): array`).
     *
     * @param callable|null $fn Fonction recevant les données et retournant les données transformées.
     * @return self Instance courante.
     *
     * @example
     * $res->onBeforeSave(static fn (array $data, bool $isCreate): array => $data);
     *
     * @example
     * $res->onBeforeSave(null);
     */
    public function onBeforeSave(?callable $fn): self
    {
        $this->beforeSave = $fn;
        return $this;
    }

    /**
     * Enregistre un hook exécuté après `insert` ou `update` (`fn(int|string $id, array $data, bool $isCreate): void`).
     *
     * @param callable|null $fn Fonction callback.
     * @return self Instance courante.
     *
     * @example
     * $res->onAfterSave(static function (int|string $id, array $data, bool $isCreate): void {});
     *
     * @example
     * $res->onAfterSave(null);
     */
    public function onAfterSave(?callable $fn): self
    {
        $this->afterSave = $fn;
        return $this;
    }

    /**
     * Enregistre un hook exécuté avant `delete` (`fn(int|string $id): bool`).
     * Retourner `false` annule la suppression.
     *
     * @param callable|null $fn Fonction callback.
     * @return self Instance courante.
     *
     * @example
     * $res->onBeforeDelete(static fn (int|string $id): bool => (int) $id !== 1);
     *
     * @example
     * $res->onBeforeDelete(null);
     */
    public function onBeforeDelete(?callable $fn): self
    {
        $this->beforeDelete = $fn;
        return $this;
    }

    /**
     * Enregistre un hook exécuté après `delete` (`fn(int|string $id): void`).
     *
     * @param callable|null $fn Fonction callback.
     * @return self Instance courante.
     *
     * @example
     * $res->onAfterDelete(static function (int|string $id): void {});
     *
     * @example
     * $res->onAfterDelete(null);
     */
    public function onAfterDelete(?callable $fn): self
    {
        $this->afterDelete = $fn;
        return $this;
    }

    /**
     * Exécute le hook `beforeSave` s'il est défini.
     *
     * @param array<string, mixed> $data Données à enregistrer.
     * @param bool $isCreate `true` pour création, `false` pour mise à jour.
     * @return array<string, mixed> Données éventuellement modifiées.
     *
     * @example
     * $clean = $res->runBeforeSave(['name' => 'Alice'], true);
     *
     * @example
     * $clean = $res->runBeforeSave(['name' => 'Alice'], false);
     */
    public function runBeforeSave(array $data, bool $isCreate): array
    {
        if ($this->beforeSave === null) {
            return $data;
        }
        $result = ($this->beforeSave)($data, $isCreate);
        return is_array($result) ? $result : $data;
    }

    /**
     * Exécute le hook `afterSave` s'il est défini.
     *
     * @param int|string $id Identifiant de la ligne.
     * @param array<string, mixed> $data Données enregistrées.
     * @param bool $isCreate `true` pour création, `false` pour mise à jour.
     * @return void
     *
     * @example
     * $res->runAfterSave(1, ['name' => 'Alice'], true);
     *
     * @example
     * $res->runAfterSave(1, ['name' => 'Alice Mod'], false);
     */
    public function runAfterSave(int|string $id, array $data, bool $isCreate): void
    {
        if ($this->afterSave !== null) {
            ($this->afterSave)($id, $data, $isCreate);
        }
    }

    /**
     * Exécute le hook `beforeDelete` s'il est défini.
     *
     * @param int|string $id Identifiant de la ligne à supprimer.
     * @return bool `true` pour autoriser la suppression, `false` pour l'annuler.
     *
     * @example
     * $allowed = $res->runBeforeDelete(2);
     *
     * @example
     * if (!$res->runBeforeDelete(1)) { return; }
     */
    public function runBeforeDelete(int|string $id): bool
    {
        if ($this->beforeDelete === null) {
            return true;
        }
        return ($this->beforeDelete)($id) !== false;
    }

    /**
     * Exécute le hook `afterDelete` s'il est défini.
     *
     * @param int|string $id Identifiant de la ligne supprimée.
     * @return void
     *
     * @example
     * $res->runAfterDelete(2);
     *
     * @example
     * $res->runAfterDelete('USR-10');
     */
    public function runAfterDelete(int|string $id): void
    {
        if ($this->afterDelete !== null) {
            ($this->afterDelete)($id);
        }
    }

    /**
     * Exporte la configuration de la ressource au format tableau associatif.
     *
     * @return array<string, mixed> Métadonnées exportables.
     *
     * @example
     * $meta = $res->toArray();
     *
     * @example
     * $label = $res->toArray()['label'];
     */
    public function toArray(): array
    {
        return [
            'table' => $this->table,
            'label' => $this->label,
            'hidden' => $this->hidden,
            'readOnly' => $this->readOnly,
            'hiddenFields' => $this->hiddenFields,
            'searchableFields' => $this->searchableFields,
            'fields' => $this->fieldsMeta,
        ];
    }
}
