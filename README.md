# My View

Portal pessoal que junta agenda, tarefas, e-mails, finanças e conhecimento em uma tela só.
Feito com Next.js 15 (App Router), React 19, Tailwind 4, Auth.js (login Google) e Neon Postgres. Hospedado na Vercel.

## Módulos

| Tela | O que faz |
|---|---|
| Hoje | Agenda, tarefas urgentes, plano do dia e notas rápidas |
| Semana | Carga e agenda dos próximos 7 dias |
| ClickUp | Listas e tarefas |
| Financeiro | Receitas e despesas PF/PJ, parcelas, recorrências e teto de gastos |
| E-mails / Newsletters | Triagem do Gmail e leitura de boletins em áudio |
| Drive / GitHub | Arquivos recentes, repositórios e CI |
| Conhecimento | Base cifrada por projeto |
| Indicadores | Métricas de produtividade |
| Administração | Quais telas cada conta pode abrir |

O assistente (texto `⌘J`, voz `⌘⇧J`) consulta esses dados e propõe ações. Tudo que altera ClickUp, Agenda ou Gmail
só acontece depois de você confirmar.

## Rodar localmente

Requer Node 22.

```bash
npm ci
cp .env.example .env.local   # preencha os valores; cada variável está explicada no arquivo
set -a; . ./.env.local; set +a
npm run db:migrate           # cria as tabelas; pode rodar de novo sem risco
npm run dev                  # http://localhost:3000
```

No Google Cloud, crie um cliente OAuth do tipo Web com o retorno `http://localhost:3000/api/auth/callback/google`
e ative as APIs de Gmail, Calendar e Drive.

## Verificações

```bash
npx tsc --noEmit
npm run lint
npm test          # todos os scripts/test-*.ts; os *-db usam um Postgres em memória, sem conta nem rede
npm run build
```

O CI roda os quatro em cada push.

## Onde fica cada coisa

- `src/app/(app)`: telas que exigem login. `src/app/api`: rotas do servidor.
- `src/lib/access-policy.ts`: qual módulo libera cada recurso. Toda rota nova precisa de `denyApi()`; `scripts/test-api-guards.ts` falha se faltar.
- `src/lib/schema.ts`: definição única do banco.
- `src/lib/assistant-*.ts`: ferramentas, confirmação e execução do assistente.
- `DESIGN_SYSTEM.md`: cores, componentes e movimento.
