# ODCi : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Elles s'appuient sur le Guide d'apprentissage ODCi (éléments de qualification 1 à 4, sud et nord du Québec), sur la fiche Québec.ca du certificat et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Cette attribution concerne la rédaction initiale.
- **Répartition :** le Ministère ne publie pas de répartition pour cet examen; les modules suivent les éléments de qualification du Guide d'apprentissage (voir `MODULES.md`).
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check odci` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes. Les doses d'hypochlorite et de désinfection de la citerne sont présentées comme des valeurs visées par la procédure de l'exploitant, non comme des exigences réglementaires.
- **Statut lors de la rédaction initiale :** banque candidate, non importée et non activée.

## Révision ciblée du 27 décembre 2026

L'exercice de dilution est autonome. Le temps de tournée compte 15 livraisons et 14 déplacements, soit 264 minutes. Le registre de chlore réglementaire se distingue d'un bon de livraison local et la compétence vise le contexte municipal précisé.

La [fiche du Ministère](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/distribution-eau-potable-vehicule-citerne) ne précise pas le nombre de questions, la durée et le seuil de réussite. Les paramètres d'entraînement d'Echelon ne décrivent pas un examen officiel.

Références consultées pour les corrections applicables : [RQEP](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2040), notamment les articles 3, 11, 12, 27, 28, 36, 39, 39.1, 40 et 44 et les annexes 1 et 4. Voir aussi le [guide d'interprétation, octobre 2026, article 44](https://cdn-contenu.quebec.ca/cdn-contenu/environnement/eau-potable/qualite-eau-potable/guide-interpretation-reglement-qualite-eau-potable.pdf#page=86).

Codex a vérifié les signalements et les cas apparentés, puis exécuté les contrôles de source, de génération et de cohérence sur les 250 questions. Un recalcul décimal indépendant des 75 expressions a confirmé les réponses numériques arrondies. Il vérifie l'arithmétique, sans valider chaque hypothèse métier. Cette revue assistée par IA ne vaut ni validation professionnelle exhaustive ni preuve de mise en ligne.

Version `2026-12-27-odci-v2-250-candidate` · SHA-256 du fichier de questions `d771d24b13db296fdc9dfaa08604c2ea620439c2893ec2860fa1842f0ecbb555`.
