# Prompt original — SOMA, estética autoral

Crie o site completo SOMA — estética autoral, usando a imagem anexada como referência principal.
Atue como designer de interfaces e desenvolvedor especializado em experiências 3D para a web. O objetivo é comunicar atendimento individual, escuta e respeito à identidade da cliente, facilitando o agendamento.

SKILLS E TECNOLOGIA
Verifique as skills disponíveis e utilize: frontend-design; gsap-core e gsap-timeline; gsap-scrolltrigger; gsap-react e gsap-performance; webapp-testing.
Informe quais estão disponíveis. Consulte a documentação oficial quando necessário.
Inspecione o projeto existente antes de alterar sua estrutura. Em projeto novo, utilize Next.js, React, TypeScript, Tailwind CSS, Three.js, React Three Fiber, Drei e GSAP com ScrollTrigger. Escolha versões estáveis compatíveis.

DIREÇÃO VISUAL
Reproduza a composição editorial da referência:
- Fundo bege quente, aproximadamente #E8D6C4.
- Texto marrom profundo, aproximadamente #2C180E.
- Escultura em cerâmica e terracota.
- Botões em vermelho queimado, aproximadamente #B72D0C.
- Divisórias finas e bastante espaço entre os elementos.
Use Bodoni Moda nos títulos, Manrope na interface e IBM Plex Mono nos indicadores. Essas fontes são aproximações da referência.
Preserve a assimetria, a escala expressiva das letras e o protagonismo da escultura. Evite gradientes roxos, cartões de vidro e grades repetidas de benefícios.

PRIMEIRA DOBRA
Cabeçalho: SOMA | estética autoral. Abordagem, Cuidados e Contato. Botão "Agendar avaliação" com seta.
Título principal: "O cuidado tem a sua forma."
Distribua o título em linhas como na referência, com "forma." em grande escala na região inferior central.
Texto de apoio: "Escuta, técnica e respeito à sua individualidade."
Posicione a escultura feminina de perfil à direita, com suas camadas se estendendo para o centro.
Inclua: "Role para descobrir"; indicador de progresso; contador 01 / 04; faixa inferior com Facial, Corporal e Sua experiência; convite "Vamos conversar?".
Mantenha textos e botões em HTML acessível e selecionável. Use a imagem anexada como referência de composição, preservando a leitura quando houver sobreposição com a escultura.

ESCULTURA 3D
A referência é uma imagem e não contém um modelo tridimensional.
Prepare um modelo GLB de rosto feminino dividido em aproximadamente 11 fatias verticais. Cada fatia deve ter geometria independente, espessura, superfícies de corte fechadas e pivô consistente.
Preserve a continuidade do perfil, especialmente nariz, boca e olhos. Use acabamento fosco e poroso, com interiores dos cortes em terracota mais escura.
Base para adaptação: https://sketchfab.com/3d-models/female-head-sculpt-270b6bb277544d0783bb34d999bf1327
Mantenha os créditos e a licença do modelo utilizado.
Quando houver acesso ao Blender e ao arquivo de origem, prepare os cortes e exporte soma-head-sliced.glb. Caso falte algum recurso, implemente a interface e a integração, registrando exatamente qual asset ainda precisa ser produzido.

MOTION
- Entrada suave dos textos e chegada das peças à composição aberta da referência.
- Pequena inclinação da escultura acompanhando o ponteiro.
- Aproximação das fatias durante a rolagem para reconstruir o rosto.
- Abertura progressiva das peças, revelando os cortes e sua profundidade.
- Microinterações discretas nas setas e nos botões.
Organize quatro capítulos reais: 01 Apresentação. 02 Abordagem. 03 Cuidados. 04 Sua experiência e contato.
Associe o contador ao capítulo visível. Preserve a estabilidade dos textos e dos controles.

SITE COMPLETO
Desenvolva os capítulos mantendo a mesma identidade visual.
Explique o atendimento em três etapas: primeiro contato, avaliação e orientação do cuidado.
Apresente opções faciais e corporais em uma lista editorial bem composta.
Centralize telefone, horários, serviços e demais informações em uma configuração editável. Utilize apenas dados fornecidos, sem inventar credenciais, depoimentos ou resultados.
Configure o WhatsApp por variável de ambiente e documente como substituir o número.

RESPONSIVIDADE E DESEMPENHO
Crie uma composição própria para celular, com título legível, escultura bem enquadrada e agendamento fácil de alcançar.
Otimize geometria, texturas e resolução de renderização. Carregue o 3D no cliente e preserve o conteúdo durante o carregamento.
Respeite prefers-reduced-motion. Prepare uma imagem estática limpa da escultura para falhas de carregamento ou ausência de WebGL.
Garanta navegação por teclado, foco visível e controles confortáveis para toque.

ENTREGA
Implemente o projeto e revise sua aparência comparando-a com a referência.
Verifique desktop e celular, menus, âncoras, agendamento, carregamento do modelo e movimento reduzido.
Execute o build e as verificações disponíveis.
Entregue o código organizado, README, documentação dos assets e capturas das versões desktop e móvel. Informe o que foi testado e qualquer dependência pendente do modelo 3D.
