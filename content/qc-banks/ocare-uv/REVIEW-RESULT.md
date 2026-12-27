# OCaRE-UV : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Le Ministère ne publie pas de guide d'apprentissage pour ce certificat; le contenu s'appuie sur la fiche Québec.ca du certificat (répartition de l'examen, identique à celle d'OCaRE), sur le Règlement sur la qualité de l'eau potable et ses pages publiques, sur les règles de compétence et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Cette attribution concerne la rédaction initiale.
- **Répartition :** les six modules suivent la répartition publiée de l'examen (13 / 20 / 20 / 17 / 7 / 23 %), voir `MODULES.md`.
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check ocare-uv` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Lien avec OCaRE :** la banque reprend la base OCaRE et ajoute des questions sur le traitement UV (dose, capteur d'intensité, alarme, panne de courant, lampe au mercure, absence de résiduel, débit nominal, désinfection de la plomberie en aval). La part commune a été recalculée lors de la révision ci-dessous.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes. Aucune dose UV minimale n'est présentée comme une exigence réglementaire. Aucune concentration de désinfection de conduite, aucune règle de levée d'avis d'ébullition et aucune fréquence d'échantillonnage pour un réseau non chloré n'est présentée comme une exigence.
- **Statut lors de la rédaction initiale :** banque candidate, non importée et non activée.

## Révision ciblée du 27 décembre 2026

Même contrôle réglementaire que pour OCaRE. Des cas UV spécifiques portent sur la qualification, la transmittance, le registre des alarmes, la perte de traitement et la distribution. Les deux banques ont 208 énoncés identiques sur 250. Les données de calcul ne définissent pas une dose réglementaire ni une méthode de validation de réacteur.

La [fiche du Ministère](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/captage-reseau-elementaires-eau-potable-avec-traitement-uv) indique de 30 à 45 questions, une durée de trois heures et une note de passage de 60 %.

Références consultées pour les corrections applicables : [RQEP](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2040), notamment les articles 3, 11, 12, 27, 28, 36, 39, 39.1, 40 et 44 et les annexes 1 et 4. Voir aussi le [guide d'interprétation, octobre 2026, article 44](https://cdn-contenu.quebec.ca/cdn-contenu/environnement/eau-potable/qualite-eau-potable/guide-interpretation-reglement-qualite-eau-potable.pdf#page=86). UV : [guide de conception des petites installations](https://cdn-contenu.quebec.ca/cdn-contenu/environnement/eau-potable/installations-municipales/guide-conception-petites-installations-eau-potable.pdf).

Codex a vérifié les signalements et les cas apparentés, puis exécuté les contrôles de source, de génération et de cohérence sur les 250 questions. Un recalcul décimal indépendant des 50 expressions a confirmé les réponses numériques arrondies. Il vérifie l'arithmétique, sans valider chaque hypothèse métier. Cette revue assistée par IA ne vaut ni validation professionnelle exhaustive ni preuve de mise en ligne.

Version `2026-12-27-ocare-uv-v2-250-candidate` · SHA-256 du fichier de questions `1975d6dad681a9144e9802edf385add3ffd09312ac2a376acdcf2830cbb03c0e`.
