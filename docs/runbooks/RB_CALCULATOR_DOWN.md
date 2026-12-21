# Runbook — Calculadora em baixo

| Campo | Valor |
|---|---|
| **Alertas que ligam aqui** | `CalculadoraSondaFalhou` (sonda falha 3× seguidas) · `CalculadoraBurnRateAlto` (burn rate SLO-1 > 6× em 6 h) |
| **SLO afetado** | SLO-1 — Disponibilidade da calculadora (99,5%) |
| **Dono** | Rodrigo Santos |
| **Última revisão** | 2026-12-18 |

> **O que este alerta significa:** utilizadores reais (ou a sonda) não conseguem abrir
> `/calculator` ou recebem erros 5xx. A funcionalidade principal do Beaver Savings está
> indisponível.
>
> **Urgência:** cada hora em baixo gasta ~30% do error budget mensal. Mitigar primeiro,
> investigar depois.

---

## 0. Confirmar em 1 minuto

1. Abrir <https://beaversavings.rodrigo-santos.pt/calculator> numa janela anónima, **no
   telemóvel com dados móveis** (exclui problemas da rede de casa).
   - ✅ Abre e calcula → provável **falso positivo** da sonda. Ir para [Falso positivo](#falso-positivo).
   - ❌ Erro, página em branco ou timeout → continuar.
2. Abrir <https://beaversavings.rodrigo-santos.pt/landing>.
   - ✅ Landing abre, calculadora não → problema **na app** (passo 1B ou 2).
   - ❌ Nada abre → problema de **alojamento, DNS ou TLS** (passo 1A).

---

## 1. Mitigar

### 1A. O site inteiro está em baixo

1. Ver o estado do fornecedor de alojamento: `https://www.vercel-status.com/`.
   - Incidente declarado do lado deles → não há nada a corrigir. Ir para [Comunicar](#4-comunicar)
     e acompanhar. Anotar a hora de início para o postmortem.
2. Verificar DNS:
   ```bash
   dig +short beaversavings.rodrigo-santos.pt
   ```
   - ✅ Esperado: `rodrigo-santos.pt -> 104.21.16.1`
   - ❌ Vazio ou diferente → verificar o painel do registo de domínio `my.ptservidor.pt`
     (domínio expirado? registo alterado?).
3. Verificar o certificado TLS:
   ```bash
   echo | openssl s_client -connect beaversavings.rodrigo-santos.pt:443 \
     -servername beaversavings.rodrigo-santos.pt 2>/dev/null | openssl x509 -noout -dates
   ```
   - ❌ `notAfter` no passado → renovar o certificado: `Clicar em "renovar domínio e efetuar o pagamento.`.
4. Se nada acima explicar → reiniciar a aplicação: `Aceder a https://vercel.com/rodrigo-santos-projects-cd3f9b5a/beaver-savings/deployments e fazer redeploy do último`.

### 1B. Houve deploy recente?

Ver o último deploy: `https://vercel.com/rodrigo-santos-projects-cd3f9b5a/beaver-savings/deployments` ou

```bash
git log --oneline -5 origin/main
```

- **Deploy nas últimas 2 h → fazer rollback já**, sem investigar:
  `"Redeploy" da última versão"`
- Esperar 2–3 min e repetir o passo 0. Se voltou ao normal → ir para [Depois do incidente](#5-depois-do-incidente).

### 1C. Base de dados

Sintoma típico: landing abre, `/calculator` abre mas falha ao guardar, ou login dá erro
(o Better Auth corre sobre esta base de dados — se ela falhar, o login falha também).

```
https://cloud.mongodb.com/v2/6a81c1bdc184ca88f14dfe30#/overview
```

---

## 2. Diagnosticar (só se o passo 1 não resolveu)

| # | Verificar | Onde | O que procurar |
|---|---|---|---|
| 1 | Erros da app | `https://petitepergola495.grafana.net/a/grafana-lokiexplore-app/explore?patterns=%5B%5D&from=now-30m&to=now&timezone=browser&var-ds=grafanacloud-logs&var-filters=&var-fields=&var-levels=&var-metadata=&var-all-fields=&var-patterns=&var-lineFilterV2=&var-lineFilters=&var-primary_label=service_name%7C%3D~%7C.%2B` | Stack traces, `ECONNREFUSED`, `Out of memory` |
| 2 | Variáveis de ambiente | `https://vercel.com/rodrigo-santos-projects-cd3f9b5a/beaver-savings/settings/environment-variables` | `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` definidas e corretas |
| 3 | Build | `https://vercel.com/rodrigo-santos-projects-cd3f9b5a/beaver-savings/deployments` | Build falhou mas o deploy avançou com artefactos parciais |
| 4 | Tráfego | `https://vercel.com/rodrigo-santos-projects-cd3f9b5a/beaver-savings/observability/query?time=1h` | Pico invulgar (bot, scraping) a esgotar recursos |

**Causas conhecidas** (acrescentar aqui depois de cada incidente):

| Sintoma | Causa | Resolução |
|---|---|---|
| — | — | — |

---

## 3. Escalar

Projeto com um único responsável — escalar significa pedir ajuda a fornecedores.

| Problema | Contacto |
|---|---|
| Alojamento | Suporte: `https://vercel.com/docs/support-center` |
| Base de dados | Suporte: `https://www.mongodb.com/services/support` |
| Domínio / DNS | Suporte: `suporte@ptservidor.pt` |
| Bug no Better Auth | <https://github.com/better-auth/better-auth/issues> |

---

## 4. Comunicar

Se a indisponibilidade passar de **15 minutos**:

- Publicar na página de estado `https://beaversavings.rodrigo-santos.pt/health` ou mostrar um banner no site.
- Texto modelo:

  > ⚠️ A calculadora do Beaver Savings está temporariamente indisponível. Estamos a
  > resolver o problema. Os teus dados estão guardados e não foram afetados.
  > Última atualização: `‹hora›`.

- ⚠️ Só escrever "os teus dados não foram afetados" depois de confirmar que a base de dados
  está íntegra.

Quando resolvido:

> ✅ A calculadora voltou a funcionar normalmente às `‹hora›`. Obrigado pela paciência.

---

## 5. Depois do incidente

- [ ] Sonda verde durante 15 min seguidos.
- [ ] Ver quanto error budget foi gasto no dashboard: `https://petitepergola495.grafana.net/dashboards`.
- [ ] Remover o banner / fechar o incidente na página de estado.
- [ ] Se gastou **> 25% do budget**: escrever postmortem curto (o que aconteceu, impacto,
      causa, o que muda).
- [ ] Atualizar este runbook: acrescentar a causa à tabela de causas conhecidas e corrigir
      qualquer passo que faltou ou estava errado.

---

## Falso positivo

Se a app funciona mas a sonda falhou:

1. Ver o detalhe da falha na ferramenta da sonda `‹link›` (timeout? região específica?).
2. Se for problema da sonda (seletor mudou após um redesign, região da sonda em baixo) →
   corrigir a sonda e **excluir o período do SLI**, anotando o motivo.
3. Se acontecer mais de 2× por mês → rever a sonda; alertas falsos ensinam a ignorar alertas.