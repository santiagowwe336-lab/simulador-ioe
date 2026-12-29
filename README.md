# Simulador IoE com BESS: página interativa

Página que explica, em oito situações, como uma arquitetura Internet of Energy
decide quando usar uma bateria. Compara um controle por horário fixo com uma
proposta baseada em regras.

Baseada no TCC *Proposta de uma Arquitetura Internet of Energy com Gerenciamento
Inteligente de Energia e Armazenamento Baseado em BESS*, de Santiago Henrique da
Silva (Engenharia da Computação, UFRPE, 2026). O simulador original em Python está
em [simulador-ioe-bess](https://github.com/santiagowwe336-lab/simulador-ioe-bess).

## Arquivos

- `index.html`: estrutura e estilo;
- `modelo.js`: o modelo do simulador, portado de Python para JavaScript;
- `dados.js`: série sintética (semente 20260811) e resultados gravados do TCC;
- `historias.js`: textos guiados de cada situação;
- `pagina.js`: gráficos, controles e navegação.

Não há etapa de build. Para ver no computador, abra o `index.html` no navegador.

## Limites

Os dados são sintéticos. O tempo de resposta e o consumo dos equipamentos vêm de
coeficientes assumidos, não de medições. A página usa a primeira das 30 repetições
do TCC, então os números ficam próximos das médias do texto, mas não são iguais.
