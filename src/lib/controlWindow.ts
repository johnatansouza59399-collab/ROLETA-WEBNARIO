import { toast } from '../components/ui'

/** Abre o painel de controle em uma janela separada (ex.: segundo monitor). */
export function openControlWindow() {
  const url = `${location.pathname}${location.search}#/controle`
  const w = window.open(url, 'roleta-controle', 'width=540,height=920')
  if (!w) toast('O navegador bloqueou a nova janela. Permita pop-ups para este site.', 'warn')
}
