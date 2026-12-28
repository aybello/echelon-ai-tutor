# Banques québécoises en français

Ces banques contiennent des questions de pratique originales pour les certificats OPA et ORD. Elles ne reproduisent pas les examens officiels et ne remplacent ni la formation obligatoire, ni l'apprentissage, ni les exigences de qualification du Québec. Echelon n'est ni affilié au ministère de l'Emploi et de la Solidarité sociale, ni approuvé par lui.

## Complément privé de 251 à 500

Les douze banques ont un complément en révision dans leur répertoire `expansion/`. Les comptes de 250 et les manifestes initiaux décrivent le premier lot. Les deux lots réunis donnent 500 exercices par cours. La publication reste distincte de cette préparation. Voir [les contrôles de la version à 500](../../docs/quebec-500-staging.md) et le manifeste `qc-500.json`. OW-3 demeure un parcours d'orientation.

## Contenu et portée du premier lot

| Répertoire | Certificat | Examen officiel | Banque Echelon |
|---|---|---|---|
| `opa/` | Préposé à l'aqueduc (OPA) | 25 à 35 questions, 3 h, 60 % | 250 questions, dont 75 calculs |
| `ord/` | Réseau de distribution d'eau potable (ORD) | 30 à 40 questions, 3 h, 60 % | 250 questions, dont 75 calculs |
| `otufd/` | Traitement d'eau souterraine avec filtration et réseau de distribution (OTUFD) | 45 à 55 questions, 3 h, 60 % | 250 questions, dont 75 calculs (candidat, non activé) |

L'examen blanc d'entraînement Echelon comporte 50 questions, une durée de 3 heures et un seuil de réussite de 60 %. Ces paramètres de pratique sont distincts de ceux des examens officiels. Les modules et leur répartition sont décrits dans chaque `MODULES.md`.

Le propriétaire a autorisé l'activation des deux banques le 15 décembre 2026, à 99 $ CA par cours pour 12 mois, avec l'aperçu normal de 15 questions. Cette autorisation n'est pas une attestation de qualification du contenu par un opérateur. Les révisions sont réalisées avec assistance d'intelligence artificielle, les calculs font aussi l'objet de vérifications déterministes, et les limites sont consignées dans `REVIEW-RESULT.md`. Aucune révision par un opérateur titulaire du certificat n'est revendiquée.

## Fichiers et construction

- `config.json` : identité, comptes et sources de la banque.
- `source/conceptual.txt` et `source/calculations.txt` : sources à modifier.
- `questions/bank-250.json`, `manifest.json` et `REVIEW.md` : sorties générées, à reconstruire plutôt qu'à modifier directement.
- `REVIEW-RESULT.md` : dossier de révision associé aux empreintes du contenu.

```sh
node scripts/qc-bank.mjs lint opa
node scripts/qc-bank.mjs lint ord
node scripts/qc-bank.mjs build opa
node scripts/qc-bank.mjs build ord
node scripts/qc-bank.mjs check opa
node scripts/qc-bank.mjs check ord
node --test scripts/qc-bank.test.mjs
```

Le constructeur conserve les nombres français, recalcule les réponses numériques et équilibre les positions des bonnes réponses. Il vérifie aussi les doublons, les longueurs et certains indices dans les choix de réponse. Ces contrôles ne prouvent pas à eux seuls l'exactitude technique ou réglementaire. Les valeurs d'exercice sont des hypothèses de calcul, pas automatiquement des seuils réglementaires. Les procédures locales, les consignes de sécurité et le règlement en vigueur prévalent.

## Application et publication

Les cours `qc-opa` et `qc-ord` ont chacun leur propre banque, leur produit individuel et leurs routes sous `/quebec/`. Les écrans réutilisent les outils d'étude communs avec une interface française. Le Québec reste distinct des parcours Ontario, WPI et États-Unis et n'est pas admissible aux affectations d'équipe.

Les fichiers source conservent `reviewStatus: unreviewed` pour distinguer la rédaction de la décision de publication. L'importateur autorisé inscrit les lignes publiées avec une attribution explicite de révision assistée par IA. Il vérifie les empreintes du paquet `content/quebec-activation-20261215.json`, refuse une destination déjà remplie et insère uniquement les questions, leurs instantanés et les métadonnées des deux banques dans une transaction. Il ne modifie aucun client, achat ou droit d'accès.

La génération locale n'importe rien. L'import confirmé, l'activation du registre et le déploiement du site sont trois étapes distinctes. Les reçus de publication privés sont la preuve de l'état réellement importé. Le registre ne doit être activé qu'après une lecture de contrôle réussie des données importées.
