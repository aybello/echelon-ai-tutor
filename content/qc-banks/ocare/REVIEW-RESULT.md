# OCaRE : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Le Ministère ne publie pas de guide d'apprentissage pour ce certificat; le contenu s'appuie sur la fiche Québec.ca du certificat (répartition de l'examen), sur le Règlement sur la qualité de l'eau potable et ses pages publiques, sur les règles de compétence et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Cette attribution concerne la rédaction initiale.
- **Répartition :** les six modules suivent la répartition publiée de l'examen (13 / 20 / 20 / 17 / 7 / 23 %), voir `MODULES.md`.
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check ocare` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes. Aucune concentration de désinfection de conduite, aucune règle de levée d'avis d'ébullition et aucune fréquence d'échantillonnage pour un réseau non chloré n'est présentée comme une exigence.
- **Statut lors de la rédaction initiale :** banque candidate, non importée et non activée.

## Révision ciblée du 27 décembre 2026

Les normes sont à l'annexe 1. Les cas distinguent les prélèvements microbiologiques du contrôle du plomb et du cuivre. Les questions précisent les avis, le suivi par le personnel municipal et la vérification des résultats de reprise. Les deux banques OCaRE et OCaRE-UV ont 208 énoncés identiques sur 250.

La [fiche du Ministère](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/captage-reseau-elementaires-eau-potable) indique de 30 à 40 questions, une durée de trois heures et une note de passage de 60 %.

Références consultées pour les corrections applicables : [RQEP](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2040), notamment les articles 3, 11, 12, 27, 28, 36, 39, 39.1, 40 et 44 et les annexes 1 et 4. Voir aussi le [guide d'interprétation, octobre 2026, article 44](https://cdn-contenu.quebec.ca/cdn-contenu/environnement/eau-potable/qualite-eau-potable/guide-interpretation-reglement-qualite-eau-potable.pdf#page=86).

Codex a vérifié les signalements et les cas apparentés, puis exécuté les contrôles de source, de génération et de cohérence sur les 250 questions. Un recalcul décimal indépendant des 50 expressions a confirmé les réponses numériques arrondies. Il vérifie l'arithmétique, sans valider chaque hypothèse métier. Cette revue assistée par IA ne vaut ni validation professionnelle exhaustive ni preuve de mise en ligne.

Version `2026-12-27-ocare-v2-250-candidate` · SHA-256 du fichier de questions `bfc65090267734860ef0ed726ee3e946bc6393aecf7b75f687142fc9a6dceb9d`.
