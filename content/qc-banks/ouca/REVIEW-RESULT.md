# OUCa : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Elles s'appuient sur le Guide d'apprentissage OUCa (éléments de qualification 1 à 5), sur la fiche Québec.ca du certificat et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Cette attribution concerne la rédaction initiale.
- **Répartition :** le Ministère ne publie pas de répartition pour cet examen; les modules suivent les éléments de qualification du Guide d'apprentissage (voir `MODULES.md`). Le système étant sans traitement, la banque ne traite pas de désinfection ni des fréquences d'échantillonnage non publiées pour les réseaux non chlorés.
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check ouca` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes.
- **Statut lors de la rédaction initiale :** banque candidate, non importée et non activée.

## Révision ciblée du 27 décembre 2026

Le suivi municipal de routine, le changement de robinet en microbiologie, les normes de l'annexe 1 et le retour à la conformité ont été précisés. Deux exercices proches distinguent maintenant hauteur de pression et dénivelé.

La [fiche du Ministère](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/captage-eau-souterraine-sans-traitement) ne précise pas le nombre de questions, la durée et le seuil de réussite. Les paramètres d'entraînement d'Echelon ne décrivent pas un examen officiel.

Références consultées pour les corrections applicables : [RQEP](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2040), notamment les articles 3, 11, 12, 27, 28, 36, 39, 39.1, 40 et 44 et les annexes 1 et 4. Voir aussi le [guide d'interprétation, octobre 2026, article 44](https://cdn-contenu.quebec.ca/cdn-contenu/environnement/eau-potable/qualite-eau-potable/guide-interpretation-reglement-qualite-eau-potable.pdf#page=86). Hydraulique : [USBR, bilan d'énergie](https://www.usbr.gov/tsc/techreferences/mands/wmm/chap02_10.html).

Codex a vérifié les signalements et les cas apparentés, puis exécuté les contrôles de source, de génération et de cohérence sur les 250 questions. Un recalcul décimal indépendant des 75 expressions a confirmé les réponses numériques arrondies. Il vérifie l'arithmétique, sans valider chaque hypothèse métier. Cette revue assistée par IA ne vaut ni validation professionnelle exhaustive ni preuve de mise en ligne.

Version `2026-12-27-ouca-v2-250-candidate` · SHA-256 du fichier de questions `dbbc9b52d118dfd813671322746d43f8379658d8adb49952510e0800495b8133`.
