# Builder Bento

Outil no-code pour créer une page de liens personnalisée (type Bento), exportable et publiable directement sur GitHub Pages.

## C'est quoi un Bento ?

Un Bento est une page composée de blocs (tuiles) que tu assembles librement. Chaque bloc peut avoir un texte, une couleur de fond ou une image, une taille, une police, et un lien cliquable. Le résultat est une page mobile-first prête à être publiée.

## Comment ça marche ?

1. Ouvre `index.html` dans ton navigateur
2. Configure tes bentos : texte, fond, taille, police, lien
3. Choisis un thème : Clean, Dark ou Auto (suit le navigateur)
4. Clique sur "Exporter Bento.zip"
5. Dépose le dossier zip sur GitHub Pages — c'est en ligne

Pour modifier plus tard, importe uniquement `Bento.zip` dans le builder.

## Ce que contient l'export

- `index.html` + `styles.css` : la version à publier
- `assets/` : les images du Bento (fichiers séparés)
- `config.json` : configuration exportee (avec references vers `assets/`)

Le rendu publie utilise les images dans `assets/`, et la reedition se fait via `Bento.zip`.

## Structure des fichiers

- `index.html` — l'outil de création
- `builder.js` — toute la logique du builder
- `builder.css` — styles du builder
- `preview.css` — styles de la preview (rendu final)

## Publier sur GitHub Pages

1. Extrais le `Bento.zip` exporté
2. Pousse le contenu sur un repo GitHub
3. Va dans Settings → Pages → Source : racine (`/`)
4. Ton Bento est en ligne sur `https://<user>.github.io/<repo>/`

## Reimporter pour modifier

1. Rouvre ton builder (`index.html`)
2. Clique sur Importer
3. Choisis le `Bento.zip` exporte
4. Modifie puis réexporte

## Licence

MIT
