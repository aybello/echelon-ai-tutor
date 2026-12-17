# OCaRE : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Le Ministère ne publie pas de guide d'apprentissage pour ce certificat; le contenu s'appuie sur la fiche Québec.ca du certificat (répartition de l'examen), sur le Règlement sur la qualité de l'eau potable et ses pages publiques, sur les règles de compétence et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Aucun autre modèle d'IA n'a été utilisé.
- **Répartition :** les six modules suivent la répartition publiée de l'examen (13 / 20 / 20 / 17 / 7 / 23 %), voir `MODULES.md`.
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check ocare` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes. Aucune concentration de désinfection de conduite, aucune règle de levée d'avis d'ébullition et aucune fréquence d'échantillonnage pour un réseau non chloré n'est présentée comme une exigence.
- **Statut :** banque candidate, non importée et non activée.
