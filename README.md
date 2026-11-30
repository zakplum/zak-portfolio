# Zak’s portfolio

A single-page static Astro portfolio with TypeScript and project case studies. No backend or environment variables are required.

## Run locally

Install Node.js 22 LTS, then run:

```sh
git clone https://github.com/zakplum/zak-portfolio.git
cd zak-portfolio
npm ci
npm run dev
```

Open the local address printed by Astro. Stop the server with Ctrl+C.

```sh
npm run build
npm run preview
```

The production build is generated in `dist/`.

## Deploy to Vercel

Import this repository, select Astro as the framework, use `npm run build` as the build command and `dist` as the output directory. No environment variables are needed. Vercel handles legacy About and project redirects through `vercel.json`.

## Edit the portfolio

- Homepage: `src/pages/index.astro`
- Project text, technology stacks and ordering: `src/content/projects/*.json`
- Content schema: `src/content.config.ts`
- Homepage case studies: `src/components/ProjectCard.astro` and `src/components/ProjectEvidence.astro`
- Colours and layout: `src/styles/editorial.css` and `src/styles/projects.css`
- Navigation and metadata: `src/layouts/Base.astro`

To add a project, create a JSON file following the collection schema with a unique slug and order. The homepage project anchors update from the collection.

## CV, contact and social previews

The public CV is `public/downloads/zak-plumridge-cv.pdf` and has the phone number removed. Check both visible text and PDF extraction before replacing it. Website contact links use the professional portfolio email address.

Project highlights and visual panel data live in each project JSON. The architecture diagrams summarise the original apps.

To add project images, place approved assets under `src/assets/projects/` and add a `gallery` array to the project JSON. Each entry needs an `image` path relative to the JSON file (for example, `../../assets/projects/example.webp`) and descriptive `alt` text. An optional `caption` can explain what the image shows or how its data was prepared.

Social images live in `public/og/` (1200 × 630 PNGs). The canonical origin is set in `astro.config.mjs` and is used for canonical and Open Graph URLs and the sitemap. If the origin changes, update `public/robots.txt` as well.
