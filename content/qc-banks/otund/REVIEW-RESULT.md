# OTUND : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Elles s'appuient sur le Guide d'apprentissage OTUND (éléments de qualification 1 à 9), sur la fiche Québec.ca du certificat et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Aucun autre modèle d'IA n'a été utilisé. Les énoncés ont été écrits de nouveau plutôt que repris de la banque OTUFD.
- **Répartition :** les modules suivent les pourcentages publiés par le Ministère pour l'examen OTUND (voir `MODULES.md`).
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check otund` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes. Les doses de désinfection des réservoirs et des conduites ne sont pas présentées comme des exigences réglementaires.
- **Statut :** banque candidate, non importée et non activée.
