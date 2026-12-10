# Nin Build Forge

Planejador estático de builds para Nin Online, com atributos, escalas de dano e o sistema de talentos da versão 6.0.6.1.

## Executar localmente

Abra `dist/index.html` no navegador. A pasta `dist` já contém o HTML, o JavaScript, os estilos e os dados usados pela aplicação.

Selecione uma vila e um clã. Em qualquer árvore, clique no talento que você quer alcançar e use **Liberar tudo**. O painel mostra os nós e o custo antes de aplicar. O atalho aprende os pré-requisitos e, ao selecionar um jutsu de clã, também inclui os jutsus anteriores. O nível, os pontos disponíveis e as escolhas exclusivas da build são respeitados.

Execute `npm run check` para validar os arquivos e o catálogo. O projeto não tem dependências npm.

A aba de clã carrega os 32 talentos do clã escolhido a partir do [catálogo do Nin Trade](https://nin-trade.pages.dev/#/talentos?c=clan). Os dados estão em `dist/clan-talents.js` e funcionam offline. Os pontos de clã do esquema antigo são devolvidos ao abrir uma build salva.

O orçamento de atributos é de 315 pontos no nível 70, 335 no nível 80 e 345 no nível 90. O controle de guilda aplica até 10% sobre cada atributo base. Bônus de guilda e de técnicas são calculados separadamente sobre a base e arredondados para baixo. Os requisitos usam atributos base. As técnicas Cursed Seal, Chakra Scalpel e Pressure Point Needle e o bônus Med Corp usam os dados de referência do [NinForge](https://ninforge.xyz/).

Em **Anéis de atributos**, configure até cinco bônus em cada anel. Em **Resumo de combate**, escolha a categoria e o modelo da arma. Os atributos do equipamento entram nas fórmulas de combate e jutsu, e os talentos de armas e de combate entram no autoataque e no crítico. Requisitos de equipamento aparecem como pendentes enquanto você simula a build. O catálogo de armas do [NinForge](https://ninforge.xyz/) está em `dist/weapons.js` e funciona offline.

Use **Condições de combate** para simular bônus dependentes do alvo, do horário, do último jutsu acertado e de outras condições. As estimativas somam bônus da categoria do golpe. Em **Crítico, arremesso, veneno e invocação**, os golpes sem base documentada usam o valor informado. Jutsus de clã mostram somente o bônus específico de Jutsu Oculto, pois suas bases de dano não estão catalogadas.

Para atualizar a cópia do catálogo, execute `node tools/import-clan-talents.mjs "caminho/do/anexo.html"` com o HTML 6.0.6.1. Ele identifica os efeitos e condições e fornece os custos padrão omitidos no catálogo.

Os ícones de caminhos e talentos usam o mapeamento do [Nin Trade](https://nin-trade.pages.dev/#/talentos), com os PNGs distribuídos em `dist/assets/talents`. Execute `node tools/import-talent-icons.mjs` para atualizar o mapeamento e os arquivos.

## Publicar no GitHub Pages

1. Envie este projeto para a branch `main` do repositório no GitHub. Inclua `.github/workflows/pages.yml` e a pasta `dist`.
2. No repositório, abra **Settings → Pages** e escolha **GitHub Actions** como fonte.
3. Execute **Publicar no GitHub Pages** pela aba **Actions**, caso o primeiro push tenha ocorrido antes da configuração. Os próximos pushes na `main` disparam a publicação automaticamente.

O workflow executa as verificações e publica a pasta `dist`, incluindo em endereços de projeto como `usuario.github.io/repositorio/`. O endereço aparece no ambiente `github-pages`.
