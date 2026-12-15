# Banques québécoises (français) — consigne de rédaction

Objectif : des questions de pratique **originales, en français du Québec**, pour les examens de
qualification obligatoire des opérateurs d'eau potable du Québec. Rien ici n'est importé, activé ni
publié : `node scripts/qc-bank.mjs` ne touche aucune base de données.

Read this in full before writing a single row. The content is written in French; this brief is in
English where it describes the mechanics, because the pipeline messages are read by the build.

## Guardrails (non négociables)

1. **Your commit touches only `content/qc-banks/<bank>/`.** Never edit anything under
   `content/us-banks/`, `content/us-banks-v2/`, `content/us-state-activation-20261210.json`,
   `shared/`, `server/` or `client/`.
2. **Every item is original practice material**, `reviewStatus: unreviewed`. These are regulated
   operator-certification topics in a province whose exams are in French: correctness and idiom both
   matter. A wrong fact here would teach an operator the wrong thing about drinking water.
3. **Write in Quebec French, not translated English.** Use the vocabulary the Guide d'apprentissage
   and the Règlement use: *borne d'incendie* (not « bouche d'incendie »), *vanne*, *conduite*,
   *chambre de vannes*, *rinçage unidirectionnel*, *chlore résiduel libre*, *avis d'ébullition*,
   *prélèvement*, *purge*, *entrée de service*, *regard*, *réseau d'aqueduc*. Never calque an English
   term. If you are unsure of a term, take it from the guide text rather than inventing one.
4. **Metric units only** (m, mm, m³, L, L/s, m³/h, kPa, m de colonne d'eau, mg/L, °C). Decimal comma
   is produced by the builder; write plain numbers in the `expression` field.
5. **Ground every regulatory claim** in what the official sources actually say (see `config.json`
   `sources` and the figures listed below). If you are not certain of a regulatory number, write the
   item about operating practice instead. Do not invent an article number, a deadline or a limit.

## Figures confirmed from the official sources (safe to use)

From Québec.ca, *Contrôle de la qualité de l'eau distribuée*, for a distribution system serving more
than 20 people:

- Bacteriological samples test for *bactéries coliformes totales et Escherichia coli (E. coli)*, taken
  *dans des endroits représentatifs de l'installation de distribution*.
- **Au moins 50 % des échantillons mensuels doivent être prélevés aux extrémités de cette installation**, sauf si elle alimente un seul bâtiment (RQEP, article 12).
- Minimum monthly bacteriological samples by population served:
  - 21 à 1 000 personnes : **2 par mois**, avec un minimum de 7 jours entre les échantillons.
  - 1 001 à 8 000 : **8 par mois**, soit 2 par semaine.
  - 8 001 à 100 000 : **1 par 1 000 personnes**, répartis également sur les semaines si possible.
  - 100 001 et plus : **100 échantillons, plus 1 par tranche de 10 000 personnes au-delà de
    100 000** (RQEP, article 11 : 101 échantillons pour 110 000 personnes).
- Où l'eau est chlorée : *le responsable doit effectuer sur place une mesure du chlore résiduel libre
  à chaque prélèvement*. Avec des chloramines, on mesure et on consigne le chlore résiduel libre **et**
  le chlore résiduel total.
- Turbidité dans le réseau : **12 échantillons par an (1 par mois), au centre du réseau**.
- Plomb et cuivre : prélèvements **entre le 1er juillet et le 1er octobre**, le nombre variant selon la
  population desservie.
- Une déclaration doit être mise à jour **dans les 30 jours** suivant une modification.

Do **not** state a minimum free-residual-chlorine concentration for the distribution system: the
0,3 mg/L figure on the ministry's page belongs to the treatment-plant disinfection table, not to the
network. You may write items about *measuring and recording* residual chlorine, about what a falling
residual suggests, and about acting on it.

### Normes de qualité (page « Normes bactériologiques et physico-chimiques »)

- *L'eau doit être exempte de la bactérie Escherichia coli et de tout autre organisme pathogène ou
  organisme indicateur d'une contamination fécale.* Il n'y a pas de limite numérique pour E. coli.
- Coliformes totaux : *pas plus de 10 bactéries coliformes totales par 100 millilitres* quand on
  utilise une méthode de dénombrement. Sur 30 jours consécutifs, **au moins 90 % des échantillons doivent être exempts de coliformes totaux si 21 échantillons ou plus sont prélevés**; avec moins de 21 échantillons, **un seul au plus peut être positif** (RQEP, annexe 1).
- **Turbidité : 5 UTN.**
- Chloramines **3,0 mg/L** (la concentration s'obtient en soustrayant le chlore résiduel libre du
  chlore résiduel total); chlorites 0,8 mg/L; chlorates 0,8 mg/L.
- Quelques normes inorganiques utiles (mg/L) : plomb 0,005; cuivre 1,0; fer — non normé ici;
  manganèse 0,12; nitrates et nitrites (en N) 10,0; nitrites (en N) 1,0; fluorures 1,50;
  arsenic 0,010; baryum 1,0; cadmium 0,005; chrome 0,050; cyanures 0,20; mercure 0,001;
  sélénium 0,010; uranium 0,020; antimoine 0,006; bore 5,0; bromates 0,010.
- Organiques : trihalométhanes totaux **80 µg/L**; acides haloacétiques **60 µg/L**;
  microcystines 1,5 µg/L (en équivalent microcystine-LR); benzène 0,5 µg/L.

### Non-conformité (page « Non-conformité aux normes »)

- En présence d'E. coli ou de coliformes fécaux, le responsable *doit immédiatement aviser les
  utilisateurs*, et la mesure exigée est de *faire bouillir l'eau pendant au moins une minute avant
  consommation* — y compris pour préparer boissons et aliments, laver les aliments crus, faire des
  glaçons et se brosser les dents. Écoles, établissements de santé et établissements touristiques
  affichent l'avis à tous les points d'accès à l'eau *dès la réception de l'information*.
- Le laboratoire accrédité avise le responsable, le Ministère et la direction de santé publique;
  en cas de contamination fécale il avise aussi le MAPAQ. Le responsable avise ensuite le Ministère
  et la santé publique en indiquant les mesures correctives, et avertit les réseaux voisins
  susceptibles de recevoir l'eau non conforme. **Aucun délai chiffré n'est publié pour ces avis :
  n'en inventez pas.**
- Dépassement bactériologique — échantillonnage de reprise sur deux jours espacés de moins de
  72 heures, selon la population desservie : 200 personnes ou moins, 1 par jour; 201 à 500, 2 par
  jour; 501 à 5 000, 4 par jour; 5 001 à 20 000, 1 par 1 000 personnes par jour; 20 001 et plus,
  20 par jour. Si l'eau est désinfectée, on analyse aussi le désinfectant résiduel.
- Retour à la conformité : il faut démontrer *l'absence de bactéries coliformes totales lors de deux
  jours d'échantillonnage espacés de moins de 72 heures*, et déterminer l'origine probable de la
  contamination (bris de conduite, infiltration, etc.).
- Autres dépassements (inorganiques, organiques, radioactifs, turbidité) : 1 échantillon par jour
  pendant deux jours espacés de moins de 72 heures, après les mesures correctives. Exception pour
  les trihalométhanes totaux et le plomb, où le responsable doit *démontrer au Ministère que les
  mesures correctives mises en place sont efficaces*.
- **La levée d'un avis d'ébullition n'est pas décrite** sur les pages publiques : n'écrivez pas de
  règle de levée. Vous pouvez écrire sur la condition de retour à la conformité ci-dessus.

### Compétence et supervision (Guide d'interprétation du RQEP, article 44)

- Dans une installation municipale de prélèvement, de traitement ou de distribution desservant au
  moins une résidence, **toutes** les tâches d'opération et de suivi sont exécutées par une personne
  reconnue compétente, y compris le prélèvement d'échantillons et les mesures sur place. Cela vaut
  aussi pour le remplaçant de fin de semaine ou de vacances.
- Un mécanicien, un plombier ou un électricien qui intervient **uniquement sur un équipement hors
  service** n'a pas à être reconnu compétent; c'est la personne reconnue compétente qui met
  l'équipement hors service et qui en assure la remise en service, *en assurant sa désinfection le
  cas échéant*.
- **Supervision immédiate acceptée** pour les travaux d'entretien ou de réparation d'une installation
  de distribution et pour la mise en service après réfection ou extension : réparation d'une conduite
  et des équipements rattachés (poteaux d'incendie, vannes, purgeurs d'air, robinets d'arrêt),
  drainage, rinçage, désinfection, prélèvement d'échantillons, interprétation des résultats et mise
  en eau de la conduite. L'employé d'un entrepreneur doit s'y conformer.
- Déclaration du responsable à transmettre dans les 30 jours : mise en service d'une installation,
  changement de propriétaire, assujettissement, demande du Ministère, ou modification des
  renseignements. **La réparation ou le remplacement d'une seule conduite n'oblige pas** une nouvelle
  déclaration, même s'il y a interruption de service pour les personnes alimentées par cette conduite.

### Ce qui n'est PAS confirmé — n'écrivez aucune question là-dessus

- La concentration de chlore, le temps de contact ou la norme (BNQ, AWWA) à suivre pour désinfecter
  une conduite neuve ou réparée. Écrivez sur la **séquence** des opérations (nettoyage, remplissage
  avec la solution, temps de contact respecté, purge, déchloration, prélèvement avant remise en
  service) sans chiffrer la concentration ni la durée.
- Les droits exigibles autres que ceux-ci : inscription à un examen de qualification **136 $**,
  inscription à une reprise d'examen **136 $**, duplicata d'une carte d'apprenti **40,50 $**
  (tarification en vigueur le 1er janvier 2026).
- Toute fréquence d'échantillonnage pour un réseau non chloré, chloraminé ou alimenté par un autre
  réseau : l'outil du Ministère la calcule, et elle n'est pas publiée en tableau.

## Répartition par module (respecter exactement)

See the bank's `MODULES.md` for the counts your batch must hit. The module header string must be
copied **verbatim** from that file, including accents and spacing.

## Format des lignes source (lu par scripts/lib/qcBank.mjs)

En-tête de section : `@Module|SOURCE|Sujet` — `SOURCE` doit être une clé de `sources` dans `config.json`.

Ligne conceptuelle (6 ou 7 champs) :
`question|bonne réponse|mauvaise 1|mauvaise 2|mauvaise 3|explication|niveau`
- `niveau` vaut `e`, `m` ou `h`. Visez environ 30 % `e`, 50 % `m`, 20 % `h`.
- L'explication fait au moins 25 caractères et dit **pourquoi**, pas seulement quoi.

Ligne de calcul (6 ou 7 champs) :
`question|formule|expression|unité|décimales|trois mauvaises valeurs séparées par des virgules|niveau`
- `expression` : chiffres et `. ( ) + - * /` seulement. Aucun identifiant, pas de `**`, pas de `//`.
  Le constructeur calcule la réponse lui-même.
- Exactement 3 mauvaises valeurs numériques, toutes différentes entre elles et de la bonne réponse
  une fois arrondies.
- `unité` est ajoutée aux quatre choix : écrivez-la une seule fois, identique pour tous.
- `formule` est la relation en mots ou en symboles, en français (« Volume = π × r² × longueur »).

Les champs ne peuvent pas contenir le caractère `|`.

## Règles de lint (elles font échouer la construction)

- **Aucun énoncé en double** dans toute la banque. Les accents sont ignorés lors de la comparaison :
  « débit » et « debit » comptent pour le même énoncé. Variez les scénarios, pas seulement les mots.
- **Quatre choix distincts** par question.
- **Mots interdits dans un choix de réponse** : toujours, jamais, automatiquement, garanti(e)(s),
  garantit, impossible, complètement, entièrement, uniquement, aucun(e), rien; ni « toutes ces
  réponses », « aucune de ces réponses », « les réponses a et b ».
- **Piège du qualificatif** : ne faites pas porter aux trois mauvaises réponses un mot-indice
  (sans, uniquement, seul, seulement, chaque, tous, toutes, impossible, indépendamment, malgré,
  non vérifié) que la bonne réponse n'a pas.
- **Équilibre de longueur** (le piège le plus courant) : la bonne réponse ne doit pas être le choix
  visiblement le plus long. Écrivez les quatre choix comme des formulations **parallèles** de longueur
  semblable. Sur l'ensemble de la banque, la bonne réponse peut être le choix le plus long dans au
  plus 35 % des questions conceptuelles, et le plus court dans au plus 35 %. Une question est signalée
  si la bonne réponse dépasse la plus longue des mauvaises de 12 caractères ou de 25 %. Le correctif
  fiable : étoffer les distracteurs, pas raccourcir la bonne réponse.
- Explication ≥ 25 caractères; question ≤ 400 caractères.

## Qualité des distracteurs

Un bon distracteur est une **erreur que commet vraiment un préposé** : confondre rinçage
unidirectionnel et rinçage conventionnel, purger du mauvais côté de la vanne, prélever au mauvais
endroit, oublier le temps de contact, lire le chlore résiduel total au lieu du libre, fermer une vanne
trop vite et provoquer un coup de bélier. N'écrivez jamais un distracteur absurde : les quatre choix
doivent se défendre devant un opérateur pressé.

## Procédure

1. `node scripts/qc-bank.mjs lint <bank>` après chaque lot — corrigez jusqu'à `"valid": true`.
2. `node scripts/qc-bank.mjs build <bank>` puis `node scripts/qc-bank.mjs check <bank>`.
3. Rapportez par banque : `<bank> : 250 (lint/build/check OK)` ou l'échec précis.

## Typographie imposée par le lint

N'utilisez que l'apostrophe droite `'` (U+0027) et le trait d'union `-`. Les caractères `’`, `—`
et `–` font échouer le lint : sans cette règle, « réseau d'aqueduc » et « réseau d’aqueduc »
compteraient comme deux sujets différents dans les totaux et dans la recherche.
