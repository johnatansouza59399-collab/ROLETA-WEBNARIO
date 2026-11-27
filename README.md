# Roleta de Prêmios

Aplicativo web de sorteio ao vivo com visual de programa de TV: roleta 3D, trilha sonora original, cronômetro e tela de vencedor com confetes.

## Como rodar

```bash
npm install
npm run dev        # desenvolvimento → http://localhost:5173
npm run build      # gera a versão final em dist/
npm run preview    # serve a versão final
npm test           # testes unitários (sorteio, matemática da roleta, importação)
```

A pasta `dist/` é um site estático: pode ser publicada em Vercel, Netlify, GitHub Pages ou qualquer hospedagem.

## Uso rápido

1. Clique em **⚙ Painel** → **Participantes** e adicione, cole ou importe a lista (CSV/TXT).
2. Ajuste textos, cores, logotipo e sons nas outras abas.
3. Clique em **▶ Modo apresentação** (abre em tela cheia e esconde os controles). **ESC** sai.
4. Clique em **GIRAR** (centro da roleta), em **INICIAR SORTEIO**, ou pressione **Espaço**.

**Dica para Zoom/Meet:** em *Sistema → Abrir painel em nova janela*, deixe o painel no segundo monitor e compartilhe só a janela da roleta. As duas janelas ficam sincronizadas.

### Atalhos
| Tecla | Ação |
|---|---|
| Espaço | Girar / girar novamente |
| Enter | Fechar a tela do vencedor |
| T / R | Iniciar-pausar / reiniciar o cronômetro |
| P | Modo apresentação |
| F | Tela cheia |
| A | Abrir o painel |
| M | Ligar/desligar sons |
| Esc | Sair do modo apresentação |

## Como o sorteio garante imparcialidade

1. O vencedor é escolhido **antes** da animação com `crypto.getRandomValues` (gerador criptográfico do navegador) e amostragem por rejeição, então todos têm exatamente a mesma chance.
2. A rotação final é calculada para que o ponteiro pare dentro da fatia do vencedor (longe das bordas).
3. A animação usa um perfil de velocidade contínuo (acelera, faz várias voltas, desacelera suavemente) e termina exatamente nesse ângulo; ao final, o app confere se a fatia sob o ponteiro é a do vencedor.

## Dados

Tudo é salvo automaticamente no navegador (localStorage). Os áudios enviados ficam no IndexedDB. Use *Sistema → Exportar backup* para levar os dados para outro computador. Não é preciso banco de dados.

## Sons

A trilha do giro, os cliques, a finalização e a fanfarra são **sintetizados e originais** (Web Audio API), sem arquivos externos. Em *Sons* você pode enviar seus próprios MP3/WAV para o giro e para a vitória (por exemplo, uma gravação que você tenha autorização para usar).

## Estrutura

```
src/
  lib/          random (CSPRNG), wheelMath, participants (CSV/TXT), audioEngine, audioDb, color
  store/        estado global persistido + sincronização entre janelas
  components/   Wheel, Timer, WinnerOverlay, Confetti, Display, ControlWindow, ui
  components/admin/  abas do painel administrativo
```
