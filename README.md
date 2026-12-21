# Nin Build Forge

Planejador estático de builds para Nin Online, com atributos, equipamento, jutsus e árvores de talentos.

## Executar localmente

Abra `dist/index.html` no navegador. A pasta `dist` já contém o HTML, o JavaScript, os estilos e os dados usados pela aplicação.

Selecione uma vila e um clã. Em qualquer árvore, clique no talento que você quer alcançar e use **Liberar tudo**. O painel mostra os nós e o custo antes de aplicar. O atalho aprende os pré-requisitos e, ao selecionar um jutsu de clã, também inclui os jutsus anteriores. O nível, os pontos disponíveis e as escolhas exclusivas da build são respeitados.

Execute `npm run check` para validar os arquivos e o catálogo. O projeto não tem dependências npm.

A referência atual é o [Nin Guide](https://nin-guide.com/builds?lang=pt). As oito árvores, as variantes de 15 clãs, de vila e de Gênio, os requisitos e efeitos de talentos e os dados de jutsus e equipamento ficam em `dist/nin-guide.js` para uso offline. O catálogo contém 513 nós da revisão 6.0.6.5. A fonte ainda sinaliza a verificação pendente da árvore entregue pelo servidor e informa que parte da revisão de jutsus e regras de efeitos corresponde à versão 6.0.6.3.

O orçamento de atributos é de 315 pontos no nível 70 e 325 no nível 75. O máximo de talentos é 222 pontos no nível 75. Os talentos podem ser liberados até o requisito de nível 73. Os nós de nível 85 e 90 ficam bloqueados. O bônus de atributos por guilda foi removido. Os requisitos usam atributos base. As técnicas Cursed Seal, Chakra Scalpel e Pressure Point Needle e o bônus Med Corp usam os dados de referência do [NinForge](https://ninforge.xyz/).

Em **Anéis de atributos**, escolha o modelo e a variante de cada anel ou preencha até cinco bônus por anel. Em **Resumo de combate**, escolha a categoria e o modelo da arma. O cálculo usa as escalas de armas documentadas e indica quando o ataque é estimado. Modelos do catálogo anterior continuam disponíveis para abrir builds que os usem.

Use **Condições de combate** para testar efeitos situacionais. Jutsus aprendidos por talentos aparecem no resumo com o grau mais alto aprendido. Os dados confiáveis de dano entram na estimativa, e técnicas com fórmula desconhecida exibem os dados disponíveis.

Em **Barra de jutsus**, equipe até 12 técnicas ativas inicialmente e até 15 com Repertório de Jutsus, incluindo utilidades como Substituição e Manto da Invisibilidade. Escolha um espaço e clique no ícone da técnica desejada. Passe o cursor sobre um ícone para ver o nome. As estatísticas da barra acompanham os atributos, equipamentos e talentos da build. Bônus passivos continuam aplicados sem ocupar espaço.

Os ícones de jutsus da barra, do catálogo e das fichas de talentos ativos são distribuídos localmente em `dist/assets/jutsus`, com o mapeamento do [Nin Guide](https://nin-guide.com/builds?lang=pt).

As descrições em português são resumos dos efeitos documentados pelo Nin Guide. O importador usa `tools/jutsu-descriptions-pt.json` para ligar os textos ao ID de cada técnica ou à família e ao grau de um jutsu de talento.

Para atualizar a cópia do Nin Guide, execute `node tools/import-nin-guide.mjs`, depois `npm run check`. Na migração de builds anteriores, os pontos da árvore de clã são devolvidos devido às mudanças de posição e significado dos talentos de clã. Os atributos, equipamentos e talentos das demais árvores são carregados normalmente.

Os ícones de caminhos e talentos usam o mapeamento do [Nin Trade](https://nin-trade.pages.dev/#/talentos), com os PNGs distribuídos em `dist/assets/talents`. Execute `node tools/import-talent-icons.mjs` para atualizar o mapeamento e os arquivos.

## Publicar no GitHub Pages

1. Envie este projeto para a branch `main` do repositório no GitHub. Inclua `.github/workflows/pages.yml` e a pasta `dist`.
2. No repositório, abra **Settings → Pages** e escolha **GitHub Actions** como fonte.
3. Execute **Publicar no GitHub Pages** pela aba **Actions**, caso o primeiro push tenha ocorrido antes da configuração. Os próximos pushes na `main` disparam a publicação automaticamente.

O workflow executa as verificações e publica a pasta `dist`, incluindo em endereços de projeto como `usuario.github.io/repositorio/`. O endereço aparece no ambiente `github-pages`.
