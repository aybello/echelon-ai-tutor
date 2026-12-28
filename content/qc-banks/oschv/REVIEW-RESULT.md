# OSChV : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Elles s'appuient sur le Guide d'apprentissage OSChV (éléments de qualification 1 à 9), sur la fiche Québec.ca du certificat et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Cette attribution concerne la rédaction initiale.
- **Répartition :** le Ministère ne publie pas de répartition pour cet examen; les modules suivent les éléments de qualification du Guide d'apprentissage (voir `MODULES.md`).
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check oschv` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes. Les doses de désinfection des réservoirs et des conduites ne sont pas présentées comme des exigences réglementaires.
- **Statut lors de la rédaction initiale :** banque candidate, non importée et non activée.

## Révision ciblée du 27 décembre 2026

L'exercice de dilution est autonome. Les notes précisent le retrait de l'aérateur pour la microbiologie. Les questions distinguent un dépassement confirmé, la répétition de l'avis et le retour à la conformité.

La [fiche du Ministère](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/traitement-complet-eau-surface-avec-desinfection-chlore-rayonnement-uv) ne précise pas le nombre de questions, la durée et le seuil de réussite. Les paramètres d'entraînement d'Echelon ne décrivent pas un examen officiel.

Références consultées pour les corrections applicables : [RQEP](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2040), notamment les articles 3, 11, 12, 27, 28, 36, 39, 39.1, 40 et 44 et les annexes 1 et 4. Hydraulique : [USBR, bilan d'énergie](https://www.usbr.gov/tsc/techreferences/mands/wmm/chap02_10.html).

Codex a vérifié les signalements et les cas apparentés, puis exécuté les contrôles de source, de génération et de cohérence sur les 250 questions. Un recalcul décimal indépendant des 75 expressions a confirmé les réponses numériques arrondies. Il vérifie l'arithmétique, sans valider chaque hypothèse métier. Cette revue assistée par IA ne vaut ni validation professionnelle exhaustive ni preuve de mise en ligne.

Version `2026-12-27-oschv-v2-250-candidate` · SHA-256 du fichier de questions `0736d0ecd4c33c8ce72cb7572ece85ea998ccdd24efbae328fb586928e48ccd7`.
