# Assets da SOMA

## Escultura 3D — `public/models/soma-head-sliced.glb`

**Situação atual: modelo provisório, gerado por código.**

O arquivo foi gerado por `scripts/build-head-model.mjs` (`npm run model`). É um perfil de rosto feminino
desenhado em curva e dividido em **11 fatias verticais**, do plano médio do rosto (fatia mais próxima da
câmera, com nariz e lábios) até a lateral da cabeça. Atende à estrutura pedida:

| Requisito | Como está |
| --- | --- |
| ~11 fatias verticais | `slice_00` … `slice_10` |
| Geometria independente por fatia | um nó por fatia |
| Espessura e cortes fechados | extrusão com tampas e chanfro |
| Pivô consistente | todas no eixo central da cabeça (x=0, y=0), deslocadas só em Z |
| Materiais | `ceramica` (faces) e `terracota` (bordas/cortes) |

O que ele **não** tem: volume esculpido de rosto (olhos, maçãs, lábios em relevo). O perfil é lido pela
silhueta das fatias.

### Asset que ainda precisa ser produzido

`soma-head-sliced.glb` a partir de **Female Head Sculpt — Ouail**
(https://sketchfab.com/3d-models/female-head-sculpt-270b6bb277544d0783bb34d999bf1327, licença
**CC Attribution**). O download exige login no Sketchfab, então não foi possível fazê-lo aqui.

Passos no Blender:

1. Importe o modelo, oriente o rosto para **+X** (perfil à direita), topo da cabeça em **+Y**.
2. Centralize: eixo vertical da cabeça em x=0, y≈0 no meio da altura do rosto.
3. Crie 11 cortes paralelos ao plano do perfil (plano XY), com **Boolean** ou **Bisect + Fill**, do plano
   médio do rosto até a lateral (só metade da cabeça, como o modelo provisório) ou atravessando a cabeça.
4. Feche as faces de corte e atribua o material `terracota` a elas; a pele recebe `ceramica`.
5. Nomeie os objetos `slice_00` (lateral, mais distante) … `slice_10` (plano médio do rosto), com origem no
   eixo central da cabeça e posição apenas em Z.
6. Decime para ~15–25 mil triângulos no total e exporte **glTF Binary (.glb)** com compressão Draco, se quiser.
7. Substitua `public/models/soma-head-sliced.glb`. A cena identifica as fatias pelo nome
   (`/^slice_\d+$/`) e os materiais por nome (`terra`/`corte` → terracota).
8. Regere as imagens estáticas (ver abaixo) e **adicione o crédito** no rodapé:
   "Female Head Sculpt" por Ouail, CC BY 4.0, com link para o modelo.

## Imagens estáticas — `public/images/`

- `soma-sculpture.webp` (desktop) e `soma-sculpture-mobile.webp` (celular): capturas da cena 3D com fundo
  transparente. Aparecem enquanto o 3D carrega e quando não há WebGL (teste com `/?static`).
- `soma-detail.webp`: recorte do rosto usado no cartão "Vamos conversar?". Se a SOMA tiver uma foto real da
  profissional, substitua este arquivo por ela.

## Textura e iluminação (Poly Haven, CC0)

- `public/textures/white_plaster_02_rough_1k.jpg` e `white_plaster_02_nor_gl_1k.jpg`: White Plaster 02,
  usada como microtextura porosa na cerâmica e na terracota.
- `public/hdri/brown_photostudio_02_1k.hdr`: Brown Photostudio 02, luz ambiente quente.

## Fontes (SIL Open Font License, via Fontsource)

Bodoni Moda (títulos), Manrope (interface), IBM Plex Mono (indicadores).
