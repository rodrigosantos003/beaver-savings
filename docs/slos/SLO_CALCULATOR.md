# Documento de SLOs — Beaver Savings: Calculadora mensal

| Campo | Valor |
|---|---|
| **Serviço** | Beaver Savings (`beaversavings.rodrigo-santos.pt`) |
| **Âmbito deste documento** | Jornada "Calcular a poupança mensal" (`/calculator`) |
| **Dono dos SLOs** | Rodrigo Santos |
| **Estado** | Rascunho, a validar com 4 semanas de dados reais |
| **Última revisão** | 2026-12-18 |
| **Próxima revisão** | 2027-03-18 |

---

## 1. Contexto do serviço

O Beaver Savings é uma ferramenta de orçamento pessoal para quem vive em Portugal. A partir do
salário líquido, dos subsídios de férias e de Natal, dos extras e das despesas, estima quanto
o utilizador consegue poupar por mês e projeta um plano anual.

**Utilizadores:** particulares que querem planear a poupança, normalmente com o recibo de
vencimento à frente. Usam o site no computador e no telemóvel (há suporte para PWA).

**O que esperam:** abrir a calculadora, introduzir os valores e ver um resultado **correto**
de imediato, sem perder o que já escreveram.

**Dependências críticas desta jornada:**

| Dependência | Tipo | Impacto se falhar |
|---|---|---|
| Alojamento da app Next.js (`Vercel`) | Infraestrutura | Calculadora não abre |
| Base de dados (`MongoDB`) | Interna | Resultados não são guardados |
| Autenticação (`BetterAuth`) | Interna | Utilizador com sessão iniciada não consegue guardar |
| DNS / CDN de `rodrigo-santos.pt` | Infraestrutura | Site inacessível |

---

## 2. Jornada crítica do utilizador

| ID | Jornada | Porque é crítica |
|---|---|---|
| CUJ-1 | Abrir a calculadora, introduzir rendimentos e despesas e obter a poupança mensal estimada | É a proposta de valor principal. Se falhar, o produto não serve para nada |

**Passos técnicos da jornada:**

1. `GET /calculator`: carregar a página.
2. Cálculo da poupança, no cliente.
3. `POST /api/snapshots`: guardar o resultado (só para utilizadores com sessão iniciada).

---

## 3. SLIs (indicadores)

### SLI-1 — Disponibilidade da calculadora

- **Definição:** proporção de pedidos à calculadora e às chamadas de API que ela faz que
  terminam sem erro do servidor.
- **Fórmula:**

  ```
  pedidos com status 2xx, 3xx ou 4xx
  ──────────────────────────────────
  total de pedidos válidos
  ```

- **Fonte de medição:** logs de pedidos do alojamento ou do reverse proxy.
- **Complemento:** uma sonda sintética a cada minuto (por exemplo Uptime Kuma, Better Stack ou
  Checkly) que abre `/calculator`, preenche um caso de teste e confirma o resultado.
  Como o tráfego é baixo, a sonda garante que há sempre dados, mesmo de madrugada.
- **Exclusões:**
  - Tráfego de bots e crawlers (user-agent conhecido)
  - Pedidos da própria sonda sintética, que são contados num SLI à parte
  - Erros `4xx` contam como **bons** (input inválido, sessão expirada)

### SLI-2 — Latência da calculadora

- **Definição:** proporção de carregamentos de `/calculator` em que o **LCP** (Largest
  Contentful Paint) medido no browser fica abaixo de **2,5 s**.
- **Fonte de medição:** Web Vitals recolhidos no cliente (`reportWebVitals` do Next.js ou
  Vercel Speed Insights, se aplicável).
- **Porquê no cliente:** a maioria dos utilizadores está no telemóvel. O tempo de resposta do
  servidor sozinho não mostra o que o utilizador sente.

### SLI-3 — Correção do cálculo

- **Definição:** proporção de execuções de um conjunto de **casos de referência** (salários,
  subsídios e despesas com resultado conhecido) em que o resultado está certo ao cêntimo.
- **Fonte de medição:** a mesma sonda sintética do SLI-1, com 5 casos que mudam a cada
  execução (por exemplo: salário mínimo, subsídios em duodécimos, rendimento com extras,
  despesas superiores ao rendimento, meta em percentagem).
- **Porquê:** numa ferramenta financeira, um resultado errado é pior do que uma página em
  baixo, porque o utilizador não sabe que está errado.

---

## 4. SLOs (objetivos)

Janela: **28 dias móveis**.

| ID | SLI | Objetivo | Error budget (28 dias) |
|---|---|---|---|
| SLO-1 | Disponibilidade da calculadora | **99,5%** | 0,5% dos pedidos ≈ 3 h 20 min de indisponibilidade |
| SLO-2 | LCP de `/calculator` < 2,5 s | **90%** | 10% dos carregamentos podem ser mais lentos |
| SLO-3 | Correção do cálculo | **100%** | Nenhum. Qualquer falha é um incidente |

### Justificação dos alvos

- **SLO-1 (99,5%):** é um projeto mantido por uma pessoa, sem on-call 24/7. 99,5% dá margem
  para deploys e manutenções sem acordar ninguém e continua a ser fiável para quem usa a
  ferramenta de vez em quando. Rever ao fim de um trimestre com dados reais.
- **SLO-2 (90% < 2,5 s):** 2,5 s é o limiar "bom" do LCP definido pela Google em Core Web
  Vitals. 90% é razoável em redes móveis variáveis.
- **SLO-3 (100%):** o cálculo é determinístico. Os casos de referência devem passar sempre;
  uma falha indica um bug ou uma regressão, nunca ruído.

---

## 5. Política de error budget

Adaptada a um projeto com uma única pessoa responsável.

| Budget restante | Estado | Ações |
|---|---|---|
| > 50% | 🟢 Saudável | Deploys normais. Pode experimentar à vontade. |
| 25% – 50% | 🟡 Atenção | Deploys só fora do horário de pico (19h–23h). Ver o que está a gastar budget. |
| 0% – 25% | 🟠 Crítico | Só deploys de correções ou com rollback fácil (ex.: redeploy da versão anterior). |
| Esgotado | 🔴 Congelado | **Sem funcionalidades novas** até o budget recuperar. A próxima sessão de trabalho é dedicada a fiabilidade. Escrever um postmortem curto. |

**SLO-3 (correção):** qualquer falha leva a uma correção imediata ou a um rollback, seja qual
for o budget dos outros SLOs. Se houver utilizadores afetados, deve ser mostrado um aviso na
página.

---

## 6. Alertas

Com pouco tráfego, os alertas de burn rate com base em pedidos reais disparam com qualquer
pico isolado. Por isso, os alertas usam a sonda sintética.

| Severidade | Condição | Canal |
|---|---|---|
| **Urgente** | Sonda falha 3 vezes seguidas (≈ 3 min) | Notificação push no telemóvel |
| **Urgente** | Qualquer caso de referência do SLO-3 falha | Notificação push no telemóvel |
| **Aviso** | Burn rate de SLO-1 > 6× em 6 h | Email |
| **Aviso** | SLO-2 abaixo de 90% em 7 dias | Email / resumo semanal |

Quando o tráfego crescer (acima de ~1 000 pedidos/dia), mudar para alertas de burn rate com
janelas múltiplas, como no exemplo do serviço de checkout.

---

## 7. Dashboards e runbooks

| Recurso | Link |
|---|---|
| Página de estado / sonda | `https://beaversavings.rodrigo-santos.pt/health` |
| Dashboard de Web Vitals | `https://petitepergola495.grafana.net/a/grafana-kowalski-app/apps/127?var-loki=grafanacloud-logs&var-prometheus=grafanacloud-prom&var-tempo=grafanacloud-traces&var-pinot=grafanacloud-events` |
| Runbook: "calculadora em baixo" | `‹a preencher›` |
| Runbook: "resultado incorreto" | `‹a preencher›` |

---

## 8. Governação

- **Revisão:** trimestral. Na primeira revisão, ajustar os alvos com base nas 4 a 12 semanas
  de dados recolhidos.
- **Alterar um alvo** exige dados que o justifiquem e registo no histórico abaixo.
- **Comunicação aos utilizadores:** não há SLA público. Se for criada uma página de estado,
  ela deve mostrar o SLO-1.

---

## 9. Histórico de alterações

| Data | Alteração | Motivo |
|---|---|---|
| 2026-12-18 | Versão inicial (rascunho) | — |