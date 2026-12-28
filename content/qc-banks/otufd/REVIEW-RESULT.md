# OTUFD : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Elles s'appuient sur le Guide d'apprentissage OTUFD (éléments de qualification 1 à 10), sur la fiche Québec.ca du certificat et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Cette attribution concerne la rédaction initiale.
- **Répartition :** les modules suivent les pourcentages publiés par le Ministère pour l'examen OTUFD (voir `MODULES.md`).
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check otufd` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes. Les concentrations et durées de désinfection des conduites ne sont pas chiffrées comme exigences : les calculs qui en utilisent précisent « selon le devis » ou « selon la procédure de l'exploitant ».
- **Statut lors de la rédaction initiale :** banque candidate, non importée et non activée. L'activation, le produit, le prix et l'import relèvent de Manus et du propriétaire.

## Révision ciblée du 27 décembre 2026

Le calcul du filtre précise les charges piézométriques, le repère commun et l'égalité des vitesses. La question sur l'instrument de mesure explicite l'effet de l'altitude. Le contrôle de retour à la conformité couvre les autres bactéries analysées.

La [fiche du Ministère](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/traitement-eau-souterraine-avec-filtration-reseau-distribution) indique de 45 à 55 questions, une durée de trois heures et une note de passage de 60 %.

Références consultées pour les corrections applicables : [RQEP](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2040), notamment les articles 3, 11, 12, 27, 28, 36, 39, 39.1, 40 et 44 et les annexes 1 et 4. Hydraulique : [USBR, bilan d'énergie](https://www.usbr.gov/tsc/techreferences/mands/wmm/chap02_10.html).

Codex a vérifié les signalements et les cas apparentés, puis exécuté les contrôles de source, de génération et de cohérence sur les 250 questions. Un recalcul décimal indépendant des 75 expressions a confirmé les réponses numériques arrondies. Il vérifie l'arithmétique, sans valider chaque hypothèse métier. Cette revue assistée par IA ne vaut ni validation professionnelle exhaustive ni preuve de mise en ligne.

Version `2026-12-27-otufd-v2-250-candidate` · SHA-256 du fichier de questions `fce37fb52303a7d7e347a2e34ff779eea780c8fa19ea59f8369e4d2d6788c25c`.
