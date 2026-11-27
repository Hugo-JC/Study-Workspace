# Study Workspace — Plano de Produto, UI e Implementação

> **Documento-base para construção no Google AI Studio**  
> **Versão:** 1.0  
> **Data:** 27 de novembro de 2026  
> **Estado:** Especificação inicial aprovada para prototipagem  
> **Nome do produto:** provisório — escolher mais tarde

---

## 0. Instruções para utilizar este documento

Este documento é a fonte de verdade inicial do projeto. Deve ser fornecido ao Google AI Studio em Build Mode e utilizado como referência durante toda a implementação.

**Regra de execução:** não tentar gerar todos os módulos numa única operação. Construir por fases, manter o projeto compilável no fim de cada fase e verificar as funcionalidades reais antes de avançar.

O agente de desenvolvimento deve:

1. Ler o documento completo antes de alterar ou criar ficheiros.
2. Confirmar que o projeto está configurado como **Next.js**, e não como um projeto React/Vite genérico.
3. Inspecionar o repositório-base recomendado antes de reutilizar componentes.
4. Utilizar Supabase como única plataforma de autenticação, base de dados e storage. **Não criar uma segunda backend com Firebase/Firestore.**
5. Utilizar componentes open source e respeitar as licenças e condições de atribuição descritas neste documento.
6. Não criar botões decorativos ou funcionalidades simuladas sem identificar claramente que são placeholders.
7. Nunca expor chaves de API, chaves secretas ou credenciais de servidor no código enviado ao browser.
8. Executar `typecheck`, `lint`, testes e `build` no fim de cada fase.
9. Não eliminar código funcional apenas para simplificar a implementação. Inspecionar dependências e efeitos antes de substituir componentes.
10. Priorizar consistência, legibilidade, acessibilidade e manutenção, em vez de adicionar bibliotecas sem necessidade.

### Decisões já definidas

| Área | Decisão |
|---|---|
| Público | Utilização pessoal e estudantes em geral |
| Modelo | Gratuito e pessoal; sem planos pagos ou faturação na primeira versão |
| Organização | Híbrida: notebooks, pastas, páginas e subpáginas |
| IA | Assistente geral + assistente contextual ligado às notas e fontes |
| Framework | Next.js com App Router |
| Linguagem | TypeScript |
| Backend | Supabase |
| Editor | Experiência híbrida: texto rico, blocos e comandos rápidos |
| UI | Minimalista, Notion-inspired, dark-first, com azul como destaque |
| Implementação | Reutilizar bases open source e desenvolver a lógica específica do produto |

### Pressupostos recomendados para a primeira versão

Algumas decisões de detalhe ainda não foram confirmadas. Para que a implementação possa avançar sem bloquear, este plano assume:

- **Cloud-first:** os dados sincronizam através do Supabase; offline completo fica fora do MVP.
- **Conta pessoal:** cada estudante cria uma conta e recebe um workspace privado. Não existe colaboração entre utilizadores na primeira versão.
- **Provider inicial de IA:** Google Gemini, através de uma camada de providers substituível.
- **Editor:** TipTap com rich text, blocos essenciais e menu `/` para inserir elementos.
- **Idioma inicial da interface:** português, com estrutura preparada para internacionalização futura. O conteúdo do utilizador pode estar em qualquer idioma.
- **Acesso:** email/password; Google OAuth pode ser acrescentado depois de a autenticação principal estar validada.
- **Sem uso offline garantido, equipas, rede social, marketplace ou pagamentos na primeira versão.**

Estes pressupostos são defaults de implementação, não novas decisões de produto irrevogáveis.

---

# 1. Visão do produto

## 1.1. Conceito

O **Study Workspace** é um ambiente pessoal de aprendizagem e gestão de conhecimento. Junta num único espaço:

- cadernos e páginas para escrever e organizar conhecimento;
- uma biblioteca de fontes e documentos;
- um assistente de IA geral e contextual;
- ferramentas de estudo ativo, como flashcards e quizzes;
- um registo realista do progresso de aprendizagem.

O produto não pretende reproduzir todas as funcionalidades do NotebookLM ou do Notion. Deve selecionar aquilo que um estudante utiliza frequentemente e apresentá-lo numa experiência mais focada.

**Proposta de valor:** abrir a aplicação, saber onde se parou, continuar a estudar, guardar o que se aprendeu e testar a compreensão sem mudar constantemente de ferramenta.

## 1.2. Problemas a resolver

1. Apontamentos e documentos espalhados por várias aplicações.
2. Dificuldade em manter uma estrutura coerente de matérias e tópicos.
3. Perda do contexto entre uma sessão de estudo e a seguinte.
4. Leitura passiva sem revisão ou teste de compreensão.
5. Assistentes de IA que respondem sem distinguir conhecimento geral de informação presente nas fontes pessoais.
6. Falta de visibilidade sobre o progresso real.

## 1.3. Princípios do produto

- **Focus over features:** cada ecrã deve ter uma tarefa principal.
- **Knowledge first:** as notas pertencem ao estudante e não ficam presas a uma conversa com IA.
- **AI with provenance:** respostas contextuais devem apontar para as fontes utilizadas.
- **User control:** o utilizador escolhe quais páginas e documentos a IA pode consultar.
- **Real progress:** não contar uma página aberta como estudo concluído.
- **Private by default:** os cadernos e documentos são privados.
- **Simple by default, expandable when needed:** funcionalidades avançadas não devem ocupar a interface principal.

## 1.4. Fora do âmbito do MVP

Não implementar na primeira versão:

- colaboração em tempo real;
- workspaces de equipa ou permissões partilhadas;
- comentários entre utilizadores;
- chat social ou comunidade;
- marketplace de documentos;
- pagamentos, subscrições ou gestão de planos;
- aplicação mobile nativa;
- sincronização offline bidirecional;
- OCR e interpretação de imagem avançada;
- importação automática de dezenas de serviços externos;
- gráficos de conhecimento complexos;
- gamificação, rankings ou streaks punitivos.

---

# 2. Arquitetura de informação e navegação

## 2.1. Navegação principal

A aplicação autenticada deve ter uma sidebar persistente com os seguintes grupos:

**WORKSPACE**
- Home
- Notebooks
- Library
- AI Assistant

**LEARNING**
- Study Room
- Progress

**BOTTOM**
- Settings
- Perfil e menu da conta

A sidebar inclui também uma secção compacta de notebooks recentes/favoritos, sem transformar a navegação numa árvore excessivamente longa.

## 2.2. Mapa de rotas

Utilizar Next.js App Router e route groups para separar autenticação e aplicação autenticada.

```text
/
├── (marketing)/
│   └── page.tsx                 # página inicial simples ou redirect para login
├── (auth)/
│   ├── login/page.tsx
│   ├── register/page.tsx
│   ├── forgot-password/page.tsx
│   └── auth/callback/route.ts
├── (workspace)/
│   ├── layout.tsx               # AppShell: Sidebar + Topbar + AI Panel host
│   ├── home/page.tsx
│   ├── notebooks/page.tsx
│   ├── notebooks/[notebookId]/page.tsx
│   ├── pages/[pageId]/page.tsx
│   ├── library/page.tsx
│   ├── library/[sourceId]/page.tsx
│   ├── assistant/page.tsx
│   ├── study/page.tsx
│   ├── study/flashcards/[deckId]/page.tsx
│   ├── study/quizzes/[quizId]/page.tsx
│   ├── progress/page.tsx
│   └── settings/page.tsx
└── api/
    ├── ai/chat/route.ts
    ├── ai/threads/[threadId]/route.ts
    ├── sources/upload/route.ts
    ├── sources/[sourceId]/process/route.ts
    ├── sources/[sourceId]/route.ts
    ├── pages/[pageId]/index/route.ts
    ├── study/generate/route.ts
    └── health/route.ts
```

A estrutura pode ser organizada com `src/app` em vez de `app` na raiz, desde que seja consistente.

## 2.3. Principais fluxos do utilizador

### Fluxo A — Começar a estudar

1. O utilizador cria uma conta e entra.
2. A aplicação cria um workspace pessoal.
3. O utilizador cria um Notebook, por exemplo, `Cybersecurity`.
4. Cria uma pasta `Fundamentals`.
5. Cria uma página `Introduction to Cybersecurity`.
6. Escreve apontamentos no editor.
7. O conteúdo é guardado automaticamente.
8. O utilizador pode marcar a página como `Learning` ou `Learned`.

### Fluxo B — Importar uma fonte e perguntar à IA

1. O utilizador abre Library.
2. Carrega um PDF, TXT, Markdown ou DOCX suportado.
3. A aplicação valida o ficheiro e envia-o para um bucket privado.
4. O sistema extrai texto, divide-o em segmentos e cria embeddings.
5. A fonte passa para `Ready`.
6. O utilizador associa a fonte a um Notebook ou seleciona-a numa conversa.
7. Faz uma pergunta no AI Assistant.
8. A IA recupera apenas os segmentos autorizados para aquele contexto.
9. A resposta apresenta referências ao documento e, quando possível, à página original.

### Fluxo C — Transformar notas em estudo ativo

1. O utilizador abre uma página.
2. Escolhe `Generate flashcards` ou `Generate quiz`.
3. A IA cria um rascunho com base no conteúdo escolhido.
4. O utilizador revê, edita e confirma a criação.
5. Os cartões aparecem na Study Room.
6. Depois de responder, o utilizador classifica a dificuldade.
7. O sistema atualiza o agendamento FSRS.
8. A atividade é refletida em Progress.

---

# 3. Especificação da UI e UX

## 3.1. Direção visual

Criar uma interface original, com a simplicidade de navegação do Notion, a precisão visual do Linear e o foco em escrita de um editor moderno. Não copiar integralmente o layout de nenhum produto.

**Características obrigatórias:**

- dark mode como tema inicial;
- light mode funcional;
- superfícies sólidas e discretas;
- bordas finas;
- contraste consistente;
- tipografia legível;
- hierarquia visual clara;
- cards apenas quando organizam informação;
- animações pequenas e rápidas;
- espaços generosos no editor;
- sem blur excessivo, glassmorphism dominante ou gradientes decorativos em excesso.

## 3.2. Design tokens iniciais

```css
:root {
  --background: #09090B;
  --surface: #111113;
  --surface-elevated: #18181B;
  --surface-hover: #202024;
  --border: #2A2A30;
  --foreground: #FAFAFA;
  --muted: #A1A1AA;
  --primary: #3B82F6;
  --primary-hover: #2563EB;
  --success: #22C55E;
  --warning: #F59E0B;
  --danger: #EF4444;
}
```

Os tokens devem ser ligados às CSS variables do sistema shadcn. Verificar o contraste real, sobretudo para texto secundário e estados desativados, e ajustar os valores quando necessário. Não usar cor como único indicador de estado.

**Tipografia:** Geist ou Inter. Utilizar uma escala contida: texto base 14–16px, títulos de página moderados e títulos de documento com espaço para respirar.

**Forma:** raios entre 8 e 12px nos elementos comuns; 14–16px em painéis maiores. Sombras suaves apenas quando ajudam a separar camadas.

**Motion:** transições de aproximadamente 140–200ms para hover, abertura de painéis e menus. Não animar a página inteira em cada navegação.

## 3.3. App Shell

### Desktop

- Sidebar principal: aproximadamente 232–248px.
- Topbar: aproximadamente 60–64px de altura.
- Conteúdo: ocupa o espaço restante, com largura controlada para leitura.
- Painel de IA: drawer lateral recolhível, aproximadamente 340–380px.
- Sidebar e painel de IA podem ser recolhidos para dar prioridade ao conteúdo.

### Topbar

- Breadcrumbs/contexto atual.
- Pesquisa global com atalho `Ctrl/Cmd + K`.
- Botão `Create`.
- Botão para abrir/fechar AI Assistant.
- Menu de perfil e preferências.

### Mobile/tablet

- Sidebar torna-se Sheet/Drawer.
- Notebook Explorer abre como drawer independente.
- Painel de IA abre como sheet de ecrã quase inteiro.
- Editor ocupa toda a largura útil.
- Botões essenciais mantêm áreas de toque confortáveis.
- Não comprimir três colunas num ecrã pequeno.

## 3.4. Dashboard / Home

**Objetivo:** indicar rapidamente onde o utilizador parou e qual pode ser o próximo passo.

Layout recomendado:

1. Header com saudação curta e data.
2. Card principal `Continue learning`, com último Notebook/página visitada e ação para retomar.
3. Secção `Your notebooks`, com 3–4 itens recentes/favoritos.
4. Secção `Due for review`, com cartões pendentes de revisão.
5. Secção `Recent notes`, com atividade real.
6. Bloco discreto `Ask your AI`, com uma caixa de pergunta e atalho para escolher contexto.
7. Resumo semanal de atividade, sem dezenas de gráficos.

Estados vazios devem explicar a próxima ação: `Create your first notebook`, `Import a source` ou `Write your first note`.

Não exigir que o utilizador defina objetivos ou cronogramas antes de poder usar o produto.

## 3.5. Notebooks e organização

Hierarquia suportada:

```text
Workspace
└── Notebook
    ├── Folder
    │   ├── Page
    │   └── Page
    ├── Page
    │   └── Subpage
    └── Linked Sources
```

- Notebooks representam áreas de conhecimento (Cybersecurity, Mathematics, Physics).
- Pastas agrupam páginas dentro de um Notebook.
- Páginas podem ter subpáginas.
- Um Notebook pode ter fontes/documentos associados.
- Páginas têm título, ícone opcional, estado de aprendizagem, tags e conteúdo.
- A hierarquia deve permitir reordenar itens, mas drag-and-drop pode ser fase posterior se atrasar o MVP.

Estados de aprendizagem:

- `Not started`
- `Learning`
- `Learned`
- `Review`

São marcadores pessoais, não uma certificação automática de domínio.

## 3.6. Editor de páginas

O editor é uma das áreas de maior prioridade.

### Layout

- Breadcrumbs no topo.
- Título do documento em destaque.
- Metadados discretos: estado, tags, última atualização.
- Área de escrita central com largura confortável (aproximadamente 720–820px).
- Toolbar de formatação discreta, que não ocupe uma linha inteira permanentemente quando não necessária.
- Menu slash `/` para inserir blocos.
- AI actions para texto selecionado.
- Botão para abrir o painel contextual de IA.

### Blocos obrigatórios no MVP

- Paragraph
- H1, H2, H3
- Bold, italic, underline, strike
- Bullet list
- Ordered list
- Task list/checklist
- Blockquote
- Code block com syntax highlighting
- Inline code
- Horizontal rule
- Link
- Image
- Table simples
- Callout/information block

### Comportamento

- Guardar automaticamente após pequeno debounce (por exemplo, 700–1000ms após a última alteração).
- Mostrar estados `Saving…`, `Saved` e `Save failed`.
- Não perder conteúdo se ocorrer erro de rede.
- Evitar sobrescrever uma versão mais recente com uma gravação atrasada, utilizando controlo otimista de concorrência (por exemplo, `updated_at`/version no momento do update).
- Guardar JSON estruturado do TipTap e uma representação em texto para pesquisa/indexação.
- Exportar para Markdown.
- Editor deve ser Client Component isolado. Em Next.js SSR, configurar TipTap com `immediatelyRender: false` para evitar hydration mismatch.
- Carregar extensões e funcionalidades mais pesadas de forma seletiva.

### AI actions no editor

Ao selecionar texto, disponibilizar:

- Explain
- Simplify
- Summarize
- Give examples
- Generate questions
- Improve clarity

A resposta deve surgir como sugestão/rascunho. O utilizador escolhe se substitui o texto; a IA não deve alterar silenciosamente a página.

## 3.7. Library

**Objetivo:** gerir os materiais de estudo, não criar um gestor de ficheiros complexo.

Tipos de ficheiro iniciais:

- PDF com texto selecionável;
- TXT;
- Markdown;
- DOCX, se o parser escolhido passar os testes de integração.

Imagens podem ser guardadas como anexos, mas OCR e extração semântica de imagens ficam fora do MVP.

### Interface

- Header `Library` + botão `Add source`.
- Zona de upload com drag-and-drop.
- Vista de lista como padrão, com nome, tipo, Notebook associado, estado e data.
- Filtros por tipo, Notebook e estado de processamento.
- Painel de detalhe da fonte com metadados e preview/texto extraído, quando disponível.

Estados da fonte:

- `Uploading`
- `Queued`
- `Processing`
- `Ready`
- `Failed`
- `Unsupported`

Cada documento deve permitir reprocessar, remover e associar/desassociar a Notebooks.

## 3.8. AI Assistant

O painel de IA deve estar disponível na página dedicada e como drawer contextual no Dashboard, Notebook e Editor.

### Modos de contexto

- `General`: sem consulta às fontes pessoais.
- `This page`: apenas a página atual e contexto explicitamente selecionado.
- `Notebook`: conteúdo indexado do Notebook atual.
- `Selected sources`: lista de páginas/documentos escolhidos pelo utilizador.

Mostrar sempre o contexto ativo como chips visíveis. Não incluir automaticamente todo o workspace em cada pergunta.

### UI do chat

- Lista lateral de conversas recentes na página dedicada.
- Mensagens com Markdown e código.
- Streaming da resposta.
- Composer com anexos/contexto.
- Botões de copiar, tentar novamente e avaliar resposta.
- Referências/fontes em cartões compactos abaixo da resposta.
- Sugestões iniciais dependentes do contexto.
- Estados de erro, limite de uso e ausência de configuração.

### Capacidades

- Explicar conceitos.
- Resumir notas e documentos.
- Responder a perguntas sobre fontes selecionadas.
- Comparar conceitos presentes em páginas diferentes.
- Criar rascunhos de flashcards e quizzes.
- Preparar plano de revisão simples com base em conteúdos escolhidos.

### Regras de confiança

- Distinguir `General knowledge` de `From your sources`.
- Em modo contextual, citar a fonte e, quando disponível, página/secção.
- Se não houver evidência suficiente, dizer claramente que as fontes selecionadas não respondem à pergunta.
- Não inventar citações, páginas ou nomes de documentos.
- A IA só pode consultar fontes pertencentes ao utilizador autenticado.
- Ações que criam ou alteram páginas/cartões devem gerar um rascunho e pedir confirmação antes de persistir.

## 3.9. Study Room

Área de estudo ativo com três separadores:

### Overview
- Revisões pendentes hoje.
- Decks recentes.
- Quizzes recentes.
- Atalho para começar uma sessão.

### Flashcards
- Criar cartões manualmente.
- Gerar cartões por IA a partir de uma página/Notebook/fonte.
- Frente e verso.
- Editar, arquivar e eliminar.
- Rever cartões e escolher uma classificação após tentar recordar a resposta.

Classificações recomendadas para a UI FSRS:
- Again
- Hard
- Good
- Easy

Não revelar automaticamente a resposta antes de o estudante tentar recordar.

### Quizzes
- Escolha múltipla.
- Verdadeiro/falso.
- Resposta curta.
- Feedback após submissão.
- Explicação da resposta correta.
- Resultado e histórico de tentativas.

As perguntas geradas por IA devem ser editáveis antes de serem guardadas.

## 3.10. Progress

Indicadores baseados em eventos reais:

- tempo de sessões de estudo;
- páginas/notas criadas;
- materiais importados;
- quizzes concluídos e resultados;
- cartões revistos;
- revisões pendentes/concluídas;
- atividade por dia/semana.

Não contabilizar tempo só porque a aplicação ficou aberta. O tempo de estudo deve vir de uma sessão iniciada pelo utilizador, com pausa/fim explícitos ou uma regra de inatividade razoável.

Usar gráficos apenas quando ajudam a compreender uma tendência. A primeira versão precisa de um resumo semanal, calendário de atividade simples e histórico cronológico.

## 3.11. Settings

- Perfil básico.
- Tema: System / Dark / Light.
- Idioma da interface (Português inicial).
- Preferências de IA e provider configurado.
- Preferências de contexto e confirmação de ações.
- Exportar dados.
- Eliminar conta e dados.
- Informação de privacidade e armazenamento.

---

# 4. Reutilização de projetos open source

A estratégia é **adaptar uma base Next.js e integrar bibliotecas especializadas**, não juntar aplicações completas.

## 4.1. Base principal — Shadcn Dashboard Next.js

**Repositório:** https://github.com/shadcndashboard/next-shadcn-dashboard  
**Licença:** MIT; o README do projeto pede também um crédito/link de atribuição no footer para os itens gratuitos.  
**Papel:** fundação visual e de navegação.

O repositório já apresenta:

- Next.js 16 App Router;
- React 19;
- TypeScript;
- Tailwind CSS v4;
- componentes shadcn com Base UI;
- dashboard e layouts;
- páginas de autenticação;
- aplicação de Notes;
- TipTap integrado;
- Recharts;
- lucide-react;
- suporte dark/light.

### O que reutilizar

- App shell, sidebar e topbar;
- padrões de layout e navegação;
- componentes UI que encaixem no design system;
- padrões de formulários, dialogs, dropdowns e tables;
- dashboard widgets apenas como exemplos;
- editor TipTap existente como referência inicial;
- tema dark/light e tokens, adaptando-os à identidade do produto.

### O que não importar integralmente

- blog, tickets e páginas administrativas sem utilidade;
- dados mockados e contextos de demonstração;
- autenticação simulada ou providers que dupliquem Supabase;
- componentes de perfil/social que não façam parte do produto.

**Licença/atribuição:** manter o aviso MIT e incluir um crédito discreto no footer ou em `Settings > About`, em conformidade com o README do projeto.

**Observação técnica:** o repositório principal do mesmo autor que utiliza Vite não é a base escolhida. Utilizar a variante `next-shadcn-dashboard`.

## 4.2. AI Chat — assistant-ui

**Repositório:** https://github.com/assistant-ui/assistant-ui  
**Documentação:** https://www.assistant-ui.com/docs  
**Licença do repositório:** MIT.  
**Papel:** interface de conversação.

Reutilizar seletivamente:

- Thread e lista de mensagens;
- Composer;
- streaming;
- estados de loading e retry;
- renderização de Markdown;
- syntax highlighting;
- attachments, se necessário;
- acessibilidade e navegação por teclado.

Integrar com Vercel AI SDK através do runtime `@assistant-ui/ai-sdk`. Escolher a variante Base UI quando disponível para ficar alinhada com a base escolhida.

**Não utilizar Assistant Cloud como dependência de persistência.** Histórico, threads e mensagens serão armazenados na nossa própria base Supabase.

## 4.3. Editor — TipTap e Tiptap UI Components

**Core:** https://github.com/ueberdosis/tiptap  
**UI Components:** https://github.com/ueberdosis/tiptap-ui-components  
**Documentação Next.js:** https://tiptap.dev/docs/editor/getting-started/install/nextjs  
**Licença:** core e componentes públicos open source sob MIT; funcionalidades associadas a serviços/recursos pagos não fazem parte do âmbito gratuito.

O repositório-base já inclui TipTap. Inspecionar primeiro o editor existente para evitar instalar versões duplicadas.

Reutilizar:

- StarterKit e extensões open source;
- componentes públicos de toolbar;
- heading/list/quote/code block controls;
- links e imagens;
- primitives de toolbar, popover e tooltip.

**Compatibilidade:** a documentação de UI Components consultada contém uma ressalva sobre suporte a React 19 e frameworks recentes. Portanto:

1. Manter o TipTap core como escolha principal.
2. Testar os UI Components públicos no Next.js/React instalados.
3. Usar apenas componentes que passem o build e os testes de interação.
4. Se algum componente falhar, construir o controlo equivalente com os primitives Base UI/shadcn existentes.
5. Não introduzir componentes pagos ou dependentes de Tiptap Cloud.

No componente editor client-side, utilizar `immediatelyRender: false` em contexto SSR, conforme a documentação oficial.

## 4.4. Repetição espaçada — TS-FSRS

**Repositório:** https://github.com/open-spaced-repetition/ts-fsrs  
**Pacote:** https://www.npmjs.com/package/ts-fsrs  
**Licença:** MIT.  
**Papel:** agendamento de revisões.

Utilizar a biblioteca para os cálculos FSRS. Não implementar uma versão própria do algoritmo.

**Compatibilidade de runtime:** a versão 6 consultada indica Node.js >=24. Antes de instalar, confirmar a versão Node disponível no ambiente Google AI Studio/deployment. Se não cumprir o requisito, escolher uma versão compatível e validada, ou manter o scheduler isolado atrás de um adapter. Não bloquear o projeto inteiro por causa desta dependência.

## 4.5. Supabase AI examples e documentação

**Exemplos:** https://github.com/supabase/supabase/tree/master/examples/ai  
**AI & Vectors:** https://supabase.com/docs/guides/ai  
**Vector columns:** https://supabase.com/docs/guides/ai/vector-columns  
**Semantic search:** https://supabase.com/docs/guides/ai/semantic-search

Utilizar como referência técnica para:

- pgvector;
- pesquisa semântica;
- embeddings;
- RPC de recuperação de chunks;
- integração com Next.js.

Não copiar uma aplicação RAG completa se isso criar dependências desnecessárias. Implementar uma camada pequena e específica para o nosso modelo de dados.

## 4.6. Regra de licenças

Antes de copiar qualquer código:

- confirmar a licença do repositório e do ficheiro específico;
- manter avisos de copyright/MIT exigidos;
- não copiar componentes pagos, assets pagos ou código com licença incompatível;
- manter `THIRD_PARTY_NOTICES.md` com nome, URL, licença e resumo da utilização;
- não assumir que uma dependência inteira é MIT apenas porque o repositório principal é MIT;
- rever também imagens, ícones, fontes e assets de demonstração.

---

# 5. Stack tecnológica

## 5.1. Stack principal

| Camada | Tecnologia | Responsabilidade |
|---|---|---|
| Framework | Next.js 16 App Router | Routing, rendering e backend HTTP |
| UI | React 19 + TypeScript | Componentes e lógica de interface |
| Styling | Tailwind CSS v4 | Tokens e estilos |
| Primitives | shadcn/ui com Base UI | Componentes acessíveis e consistentes |
| Icons | lucide-react | Ícones |
| Rich text | TipTap | Editor de páginas |
| AI chat UI | assistant-ui | Thread, messages e composer |
| AI runtime | Vercel AI SDK v7, se compatível no momento | Streaming, tools e integração com modelos |
| AI provider | Google Gemini inicialmente | Respostas gerais e contextuais |
| Embeddings | Gemini Embedding 2, sujeito a validação | Representação vetorial das fontes |
| Backend | Supabase | Plataforma de dados |
| Database | PostgreSQL | Dados relacionais |
| Vector search | pgvector | Pesquisa semântica |
| Auth | Supabase Auth + `@supabase/ssr` | Conta e sessão |
| File storage | Supabase Storage | PDFs e anexos privados |
| State | Zustand | Estado local global de UI |
| Server-state | TanStack Query, apenas onde necessário | Cache/mutações client-side |
| Forms | React Hook Form + Zod | Validação de formulários |
| Charts | Recharts | Estatísticas simples |
| Dates | date-fns | Datas e intervalos |
| Motion | `motion` | Microinterações |
| Review scheduler | `ts-fsrs` | Repetição espaçada |
| Testing | Vitest + Testing Library + Playwright | Testes unitários e E2E |

**Não manter bibliotecas duplicadas para a mesma função.** Por exemplo, não usar SWR e TanStack Query em simultâneo; não manter Framer Motion e Motion em duplicado sem justificação; não adicionar um segundo editor rich text.

O projeto-base tem dependências próprias. Fazer auditoria ao `package.json` e manter apenas as que forem realmente usadas.

## 5.2. Versões

Não fixar números antigos deste documento. No momento da criação:

- escolher versões estáveis atuais;
- respeitar peer dependencies entre Next.js, React, assistant-ui, AI SDK, TipTap e Base UI;
- não instalar `latest` sem verificar compatibilidade;
- manter apenas um lockfile;
- registar as versões escolhidas no README e no lockfile.

O repositório Next.js recomendado apresenta uma combinação atual de Next 16, React 19, Tailwind 4 e TipTap 3. Isso é um bom ponto de partida, mas o build completo do nosso produto tem de validar todas as dependências adicionadas.

## 5.3. Organização do código

Sugestão de estrutura modular:

```text
src/
├── app/
│   ├── (auth)/
│   ├── (workspace)/
│   └── api/
├── components/
│   ├── ui/                       # Base UI / shadcn
│   ├── layout/                   # AppShell, Sidebar, Topbar
│   ├── shared/                   # EmptyState, ConfirmDialog, StatusBadge
│   └── providers/                # Theme, Query, App providers
├── features/
│   ├── dashboard/
│   ├── notebooks/
│   ├── pages/
│   ├── editor/
│   ├── library/
│   ├── assistant/
│   ├── study-room/
│   ├── progress/
│   └── settings/
├── lib/
│   ├── supabase/
│   │   ├── client.ts
│   │   ├── server.ts
│   │   └── middleware.ts         # helper de atualização de sessão, se necessário
│   ├── ai/
│   │   ├── providers/
│   │   ├── prompts/
│   │   ├── retrieval/
│   │   ├── tools/
│   │   └── citations/
│   ├── documents/
│   │   ├── parsers/
│   │   ├── chunking/
│   │   └── indexing/
│   ├── fsrs/
│   ├── validation/
│   └── utils/
├── server/
│   ├── repositories/
│   └── services/
├── hooks/
├── stores/
└── types/

supabase/
├── migrations/
├── seed.sql
└── config.toml

public/
└── ...
```

Manter `lib/supabase/session.ts` como helper interno; não o confundir com a convenção de routing do Next.js. Em Next.js 16, a convenção de interceptação chama-se `proxy.ts` (substitui a antiga convenção `middleware.ts`).

### Regras de arquitetura

- Preferir React Server Components para páginas e leitura de dados quando possível.
- Marcar componentes como Client Components apenas quando precisem de estado, eventos, editor, chat ou APIs do browser.
- Não transformar todo o layout numa aplicação client-side.
- Manter acesso ao Supabase dentro de `lib/supabase` e `server/repositories`.
- Validar inputs no servidor com Zod.
- Manter regras de negócio em serviços independentes dos componentes React.
- Manter operações de IA no servidor.
- Zustand é para estado de interface, não como cópia da base de dados.

---

# 6. Backend e modelo de dados

## 6.1. Modelo de propriedade

Cada conta recebe um workspace pessoal. O workspace existe como entidade para manter o modelo organizado, mas a primeira versão não implementa membros ou partilha.

As tabelas de dados do utilizador devem conter `workspace_id` ou uma relação inequívoca ao proprietário, permitindo aplicar RLS de forma consistente.

## 6.2. Entidades

| Tabela | Campos principais | Descrição |
|---|---|---|
| `profiles` | `id`, `display_name`, `avatar_path`, `locale`, timestamps | Perfil ligado a `auth.users` |
| `workspaces` | `id`, `owner_id`, `name`, timestamps | Workspace pessoal, único por conta no MVP |
| `notebooks` | `id`, `workspace_id`, `title`, `description`, `icon`, `color`, `is_favorite`, `archived_at` | Áreas de conhecimento |
| `folders` | `id`, `notebook_id`, `parent_folder_id`, `name`, `sort_order` | Pastas hierárquicas |
| `pages` | `id`, `notebook_id`, `folder_id`, `parent_page_id`, `title`, `content_json`, `content_text`, `learning_status`, `is_favorite`, `sort_order`, timestamps | Notas e subpáginas |
| `tags` | `id`, `workspace_id`, `name`, `color` | Etiquetas |
| `page_tags` | `page_id`, `tag_id` | Relação N:N |
| `sources` | `id`, `workspace_id`, `title`, `source_type`, `storage_path`, `external_url`, `mime_type`, `size_bytes`, `checksum`, `processing_status`, `extracted_text`, `page_count`, timestamps | Documentos e links |
| `notebook_sources` | `notebook_id`, `source_id` | Fontes associadas a Notebooks |
| `page_sources` | `page_id`, `source_id` | Relação entre uma página e as suas fontes |
| `knowledge_chunks` | `id`, `workspace_id`, `origin_type`, `origin_id`, `chunk_index`, `content`, `embedding`, `embedding_model`, `embedding_dimensions`, `metadata`, timestamps | Segmentos indexados de páginas e documentos |
| `ai_threads` | `id`, `workspace_id`, `title`, `context_mode`, `context_refs`, timestamps | Conversas |
| `ai_messages` | `id`, `thread_id`, `role`, `content_parts`, `citations`, `model`, `usage`, `created_at` | Mensagens e referências |
| `flashcard_decks` | `id`, `workspace_id`, `notebook_id`, `title`, timestamps | Grupos de cartões |
| `flashcards` | `id`, `deck_id`, `front`, `back`, `source_page_id`, `fsrs_state`, `due_at`, timestamps | Cartões e estado de revisão |
| `review_logs` | `id`, `flashcard_id`, `rating`, `reviewed_at`, `elapsed_days`, `scheduled_days`, `state_before`, `state_after` | Histórico de revisões |
| `quizzes` | `id`, `workspace_id`, `notebook_id`, `title`, `source_refs`, timestamps | Questionários |
| `quiz_questions` | `id`, `quiz_id`, `question_type`, `prompt`, `options`, `answer_key`, `explanation`, `sort_order` | Perguntas |
| `quiz_attempts` | `id`, `quiz_id`, `score`, `started_at`, `completed_at` | Tentativas |
| `quiz_answers` | `id`, `attempt_id`, `question_id`, `answer`, `is_correct`, `feedback` | Respostas |
| `study_sessions` | `id`, `workspace_id`, `notebook_id`, `page_id`, `started_at`, `ended_at`, `duration_seconds`, `status` | Sessões explícitas |
| `activity_events` | `id`, `workspace_id`, `event_type`, `entity_type`, `entity_id`, `metadata`, `created_at` | Eventos usados em Progress |
| `user_settings` | `user_id`, `theme`, `ai_preferences`, `review_preferences`, timestamps | Preferências |

Os tipos finais e nomes podem ser ajustados ao esquema SQL, mas não eliminar entidades sem rever os fluxos dependentes.

## 6.3. Relações principais

```mermaid
erDiagram
    AUTH_USER ||--|| PROFILE : has
    AUTH_USER ||--|| WORKSPACE : owns
    WORKSPACE ||--o{ NOTEBOOK : contains
    NOTEBOOK ||--o{ FOLDER : contains
    NOTEBOOK ||--o{ PAGE : contains
    FOLDER ||--o{ PAGE : organizes
    PAGE ||--o{ PAGE : parent_of
    WORKSPACE ||--o{ SOURCE : stores
    NOTEBOOK }o--o{ SOURCE : references
    PAGE }o--o{ SOURCE : references
    PAGE ||--o{ KNOWLEDGE_CHUNK : indexes
    SOURCE ||--o{ KNOWLEDGE_CHUNK : indexes
    WORKSPACE ||--o{ AI_THREAD : owns
    AI_THREAD ||--o{ AI_MESSAGE : contains
    NOTEBOOK ||--o{ FLASHCARD_DECK : contains
    FLASHCARD_DECK ||--o{ FLASHCARD : contains
    FLASHCARD ||--o{ REVIEW_LOG : records
    NOTEBOOK ||--o{ QUIZ : contains
    QUIZ ||--o{ QUIZ_QUESTION : contains
    QUIZ ||--o{ QUIZ_ATTEMPT : receives
    QUIZ_ATTEMPT ||--o{ QUIZ_ANSWER : contains
    WORKSPACE ||--o{ STUDY_SESSION : records
    WORKSPACE ||--o{ ACTIVITY_EVENT : records
```

## 6.4. Regras de base de dados

- Usar UUID como primary key.
- Usar `timestamptz` para datas.
- Criar índices para foreign keys, `workspace_id`, `notebook_id`, `created_at`, `due_at` e campos de pesquisa.
- Usar constraints para impedir relações entre entidades de workspaces diferentes.
- `pages.content_json` guarda o JSON TipTap.
- `pages.content_text` guarda texto normalizado para pesquisa e indexação.
- `knowledge_chunks` precisa de metadados de origem para reconstruir citações.
- Guardar `embedding_model` e `embedding_dimensions`; não misturar vetores de modelos/dimensões diferentes.
- Atualizar/invalidar chunks quando uma página ou fonte muda.
- Utilizar migrations versionadas, nunca depender apenas de alterações manuais no dashboard do Supabase.

---

# 7. Autenticação, autorização e segurança

## 7.1. Autenticação

- Supabase Auth.
- Email/password como fluxo inicial.
- Recuperação de password.
- Confirmação de email se configurada no projeto.
- OAuth Google opcional numa fase seguinte.
- Sessão baseada em cookies com `@supabase/ssr` para Next.js.

A documentação atual do Supabase indica que `@supabase/ssr` continua em beta. Isolar a implementação em dois helpers (`createClient` browser e server), acompanhar alterações oficiais e não espalhar chamadas de autenticação por componentes. [Documentação Supabase SSR](https://supabase.com/docs/guides/auth/server-side).

Em Next.js 16, a convenção antiga `middleware.ts` foi renomeada para `proxy.ts`. Se for necessário atualizar cookies/sessão a nível de pedido, seguir a convenção atual. Proxy serve para lógica antecipada/redirects; **não é a única camada de autorização**. [Next.js Proxy](https://nextjs.org/docs/app/api-reference/file-conventions/proxy).

## 7.2. Row Level Security (obrigatório)

Ativar RLS em todas as tabelas que contenham dados privados.

Política geral:

- utilizador só pode ler linhas do seu workspace;
- utilizador só pode inserir linhas em workspaces de que é proprietário;
- utilizador só pode atualizar/eliminar as suas próprias linhas;
- `knowledge_chunks` tem a mesma restrição do workspace de origem;
- mensagens só podem ser acedidas se a thread pertencer ao workspace do utilizador;
- respostas RPC de pesquisa vetorial devem filtrar por workspace e respeitar identidade/RLS;
- Storage deve ter políticas de acesso por proprietário e caminho.

Criar e testar políticas para `SELECT`, `INSERT`, `UPDATE` e `DELETE`. Não confiar apenas em esconder botões na interface.

## 7.3. Gestão de chaves

- `NEXT_PUBLIC_*` apenas para valores que podem ser públicos, como URL Supabase e publishable key.
- Nunca usar prefixo `NEXT_PUBLIC_` para chaves Gemini, secret keys Supabase ou tokens privados.
- Preferir operações com sessão do utilizador e RLS; evitar service-role key no fluxo normal.
- Se uma operação administrativa precisar de secret key, executá-la exclusivamente no servidor e limitar o seu âmbito.
- Não guardar `.env.local` no Git.
- Configurar secrets no ambiente de execução do Google AI Studio/Cloud Run ou do hosting escolhido.

## 7.4. Segurança do upload

- Bucket `source-files` privado.
- Caminho de ficheiro: `<user_id>/<source_id>/<safe_filename>`.
- Validar MIME type e extensão no servidor; não confiar no browser.
- Definir limite de tamanho da aplicação (recomendação inicial: 15 MB por ficheiro; valor configurável).
- Supabase Free documenta limite global máximo de 50 MB por ficheiro; o limite da aplicação deve ser inferior e pode mudar conforme o plano/configuração. [Storage file limits](https://supabase.com/docs/guides/storage/uploads/file-limits).
- Não disponibilizar URLs públicas para documentos privados.
- Utilizar signed URLs de curta duração quando necessário.
- Implementar política RLS em `storage.objects` para upload, leitura, atualização e remoção. [Storage access control](https://supabase.com/docs/guides/storage/security/access-control).
- Rejeitar tipos de ficheiro não suportados.
- Normalizar nomes de ficheiro e impedir path traversal.
- Não interpretar ficheiros como HTML executável.

---

# 8. Arquitetura do AI Assistant e RAG

## 8.1. Separação de responsabilidades

A IA tem dois modos:

### General AI

Recebe a pergunta e instruções gerais do produto, sem pesquisar automaticamente o workspace.

### Contextual AI

Recebe a pergunta, o modo de contexto, as referências escolhidas e os segmentos recuperados por pesquisa.

O modelo nunca deve receber o workspace inteiro por defeito.

## 8.2. Stack de IA

- UI: assistant-ui.
- Runtime: Vercel AI SDK e adapter `@assistant-ui/ai-sdk`, usando a versão corrente compatível documentada por assistant-ui.
- Provider inicial de texto: Google Gemini através do provider oficial do AI SDK.
- Embeddings: Gemini Embedding 2, se a disponibilidade e os limites da API forem adequados; usar uma dimensão inicial de 768 para equilibrar custo e armazenamento, desde que o modelo aceite essa configuração no momento da implementação.
- Vector store: Supabase PostgreSQL + pgvector.
- Persistência: tabelas próprias `ai_threads` e `ai_messages`.

A documentação de assistant-ui consultada indica AI SDK v7 como a versão atual para novos projetos. Verificar sempre as versões suportadas antes de instalar. [assistant-ui AI SDK runtime](https://www.assistant-ui.com/docs/runtimes/ai-sdk/overview).

## 8.3. Pipeline de ingestão

```mermaid
flowchart TD
    A[PDF / TXT / Markdown / DOCX] --> B[Upload privado]
    B --> C[Validar e registar source]
    C --> D[Extrair texto]
    D --> E[Normalizar texto]
    E --> F[Dividir em chunks]
    F --> G[Gerar embeddings]
    G --> H[Guardar chunks + metadata + vectors]
    H --> I[Source Ready]
```

### Chunking inicial

- Segmentos por volta de 600–900 tokens.
- Overlap aproximado de 80–120 tokens.
- Tentar respeitar parágrafos e headings, sem cortar frases de forma arbitrária.
- Guardar `chunk_index`, título, número de página do PDF, secção e offsets quando disponíveis.
- Guardar versão do parser e modelo de embedding.
- A dimensão e o tamanho dos chunks devem ser ajustáveis após testes com documentos reais em português e inglês.

## 8.4. Modelo de embeddings

A documentação da Google apresenta `gemini-embedding-2` como modelo multimodal com suporte multilingue e dimensões flexíveis. Para o MVP, utilizar apenas texto extraído dos documentos; a ingestão de imagem/áudio/vídeo fica fora do âmbito. [Gemini Embedding 2](https://deepmind.google/models/gemini/embedding/).

Regras:

- usar a mesma versão/modelo e a mesma dimensão para os embeddings guardados e para as queries;
- manter a identificação do modelo em cada chunk;
- ao alterar o modelo, executar reindexação controlada;
- usar o task type apropriado para retrieval (documentos vs perguntas), conforme a documentação do modelo;
- não comparar embeddings de modelos diferentes.

## 8.5. Retrieval e citações

1. Validar a sessão do utilizador.
2. Validar que a thread, Notebook, página e fontes pertencem ao workspace.
3. Determinar o contexto ativo.
4. Gerar embedding da pergunta se o modo for contextual.
5. Executar pesquisa vetorial filtrada por workspace e referências autorizadas.
6. Recuperar inicialmente até 6 segmentos relevantes.
7. Opcionalmente combinar pesquisa lexical PostgreSQL com pesquisa vetorial para termos técnicos e nomes exatos.
8. Construir o contexto com título, fonte, página e snippet.
9. Enviar ao modelo uma instrução clara para responder apenas com suporte nos segmentos quando estiver no modo contextual.
10. Persistir a resposta e os metadados das citações.
11. Renderizar fontes com links para a página ou documento.

**Importante:** a documentação Supabase recomenda usar RPC/Postgres function para executar operadores vetoriais através do client. A função deve aplicar filtro de `workspace_id` e manter a segurança/RLS. [Supabase Vector Columns](https://supabase.com/docs/guides/ai/vector-columns).

## 8.6. Tools da IA

Tools iniciais permitidas:

- `search_knowledge`: procurar conteúdo dentro do âmbito autorizado.
- `get_page_context`: obter o conteúdo de uma página autorizada.
- `draft_flashcards`: criar rascunhos de cartões.
- `draft_quiz`: criar rascunho de quiz.
- `draft_note`: propor estrutura/texto para uma nota.

Regras de tool execution:

- validar propriedade no servidor em cada tool;
- aplicar Zod aos argumentos;
- não aceitar IDs fornecidos pelo modelo sem validar ownership;
- tools de escrita apenas criam drafts na primeira versão;
- pedir confirmação do utilizador para persistir qualquer alteração;
- não permitir que o modelo apague páginas, ficheiros ou histórico.

## 8.7. Persistência de conversas

Guardar:

- thread id;
- título;
- contexto escolhido;
- mensagens e parts;
- modelo utilizado;
- data/hora;
- citações;
- usage/token metadata se disponibilizado;
- estado de erro quando a geração falha.

Não depender de Assistant Cloud para manter histórico.

## 8.8. Controlo de custos

O produto é gratuito para o utilizador, mas APIs, armazenamento e hosting podem ter limites ou custos. Não prometer IA ilimitada.

Implementar:

- provider configurável por adapter;
- modelo configurável por env;
- rate limit por utilizador;
- limite diário configurável no servidor;
- registo de chamadas e usage quando disponível;
- mensagens claras quando a quota acaba ou a chave não está configurada;
- modo sem IA funcional para Notebook, Library e Study Room;
- possibilidade de desativar IA contextual para documentos específicos.

---

# 9. Processamento de documentos

## 9.1. Formatos

MVP:

- PDF textual;
- TXT;
- Markdown;
- DOCX somente depois de validar o parser escolhido no Node runtime do projeto.

Fora de âmbito inicial:

- OCR em PDFs digitalizados;
- OCR de imagens;
- transcrição de áudio;
- extração de vídeo;
- documentos com proteção/DRM;
- ficheiros executáveis.

## 9.2. Arquitetura de processamento

Criar uma interface de parsers:

```ts
interface DocumentParser {
  supports(mimeType: string, fileName: string): boolean;
  extract(input: ArrayBuffer): Promise<{
    text: string;
    pages?: Array<{ pageNumber: number; text: string }>;
    metadata?: Record<string, unknown>;
  }>;
}
```

Cada tipo de documento tem uma implementação própria. O restante pipeline não deve depender diretamente de uma biblioteca de PDF/DOCX.

## 9.3. Processamento no MVP

- Upload direto para Supabase Storage com sessão do utilizador.
- Criar registo Source com estado `Queued`.
- Invocar Route Handler Next.js com runtime Node para processar ficheiros pequenos e médios.
- Atualizar estados durante o processamento.
- Guardar texto extraído e chunks.
- Gerar embeddings em lotes.
- Em falha, guardar mensagem resumida e permitir `Retry`.
- Não executar processamento longo em background sem uma fila durável.

Evitar processamento pesado em Supabase Edge Functions sem verificar os limites atuais: a documentação alojada indica limites de CPU/memória e duração que podem tornar parsing pesado inadequado. [Supabase Edge Function limits](https://supabase.com/docs/guides/functions/limits).

Para a primeira versão, o limite de ficheiro e o tamanho dos documentos devem manter o processamento previsível. Uma fila dedicada pode ser introduzida mais tarde se os testes mostrarem que é necessária.

---

# 10. Study Room e FSRS

## 10.1. Flashcards

Cada cartão tem:

- pergunta/frente;
- resposta/verso;
- deck;
- origem opcional (página/fonte);
- estado FSRS;
- próxima data de revisão;
- histórico de avaliações.

O conteúdo gerado por IA é sempre editável antes de guardar.

## 10.2. Revisão

Fluxo:

1. Mostrar pergunta.
2. Dar tempo ao estudante para recordar.
3. Revelar resposta.
4. Estudante escolhe Again/Hard/Good/Easy.
5. Chamar TS-FSRS para calcular o estado seguinte.
6. Guardar cartão atualizado e review log numa única operação lógica.
7. Mostrar próximo cartão devido.

Persistir o objeto de estado necessário à biblioteca, não apenas a data calculada. O histórico deve permitir reconstruir e corrigir a sequência de revisão.

## 10.3. Quizzes

Tipos iniciais:

- multiple choice;
- true/false;
- short answer.

Para respostas abertas, o feedback de IA deve ser explicativo e apresentado como apoio, não como avaliação infalível. O utilizador deve poder rever a resposta e a explicação.

## 10.4. Sessões de estudo

- Start, Pause, Resume e Finish.
- Associar opcionalmente a Notebook/Página.
- Guardar tempo real em segundos.
- Fechar sessões abandonadas com uma regra de segurança para não somar horas irreais.
- Mostrar resumo após a sessão.

---

# 11. Pesquisa global e pesquisa contextual

Separar dois problemas:

### Pesquisa global de navegação

Procurar títulos de Notebooks, Pastas, Páginas, Tags e Sources. Utilizar PostgreSQL full-text/ILIKE no início, com debounce e paginação.

### Pesquisa semântica da IA

Utilizar embeddings apenas quando o modo contextual estiver ativo. Aplicar filtros de segurança e scope antes de devolver chunks.

Adicionar pesquisa híbrida (lexical + semântica) quando o MVP semântico estiver estável. Não é necessário implementar um motor de pesquisa externo.

---

# 12. Plano de implementação por fases

Cada fase deve terminar com código funcional, testes e um pequeno relatório do que foi implementado. Não começar a fase seguinte com erros de build conhecidos.

## Fase 0 — Repository Inspection e Project Bootstrap

**Objetivo:** confirmar a base e deixar a aplicação a correr com Next.js.

Tarefas:

1. Importar/inspecionar `shadcndashboard/next-shadcn-dashboard`.
2. Confirmar licença, estrutura, componentes, providers e dados mockados.
3. Auditar `package.json` e peer dependencies.
4. Confirmar Node e package manager.
5. Remover ou isolar páginas que não pertencem ao produto.
6. Criar o nome provisório, metadata e tokens visuais.
7. Confirmar `dev`, `lint`, `typecheck` e `build`.
8. Criar `THIRD_PARTY_NOTICES.md`.

**Aceitação:** aplicação Next.js compila e apresenta um App Shell adaptado à identidade do Study Workspace, sem funcionalidades falsas apresentadas como reais.

## Fase 1 — Foundation, Auth e App Shell

Tarefas:

1. Configurar Supabase project e variáveis de ambiente.
2. Integrar `@supabase/ssr` com helpers browser/server conforme documentação atual.
3. Criar fluxo login, registo e recuperação.
4. Criar perfil e workspace pessoal após primeiro login.
5. Ativar RLS inicial e testar isolamento de utilizadores.
6. Criar layout autenticado, sidebar, topbar, mobile navigation e theme provider.
7. Implementar Command Palette e Quick Create básico.
8. Adicionar loading, error e empty states globais.

**Aceitação:** duas contas de teste não conseguem ler nem modificar os dados uma da outra; navegação responsiva e tema funcionais.

## Fase 2 — Knowledge Workspace

Tarefas:

1. Criar migrations para Notebooks, Folders, Pages e Tags.
2. Criar listagem e criação de Notebooks.
3. Criar pastas e hierarquia de páginas.
4. Integrar TipTap.
5. Implementar editor, toolbar, slash menu e blocos essenciais.
6. Implementar autosave e prevenção de conflitos básicos.
7. Criar estados de aprendizagem, tags e favoritos.
8. Implementar pesquisa global de títulos/conteúdo.
9. Implementar exportação Markdown de páginas.

**Aceitação:** o utilizador cria um Notebook, várias pastas/páginas, edita notas, atualiza a página e continua a encontrar o conteúdo guardado. O estado de save é visível e erros não apagam o texto.

## Fase 3 — Library e Document Processing

Tarefas:

1. Criar bucket privado e políticas Storage.
2. Criar registos Source e associação a Notebooks/Páginas.
3. Implementar upload com validação, limite e progress.
4. Implementar parser PDF textual, TXT e Markdown.
5. Adicionar DOCX apenas após teste real.
6. Criar estados de processamento e retry.
7. Normalizar texto e gerar chunks.
8. Guardar metadados, conteúdo e âncoras de página.
9. Criar preview e detalhe da fonte.

**Aceitação:** um PDF/TXT/Markdown de teste é carregado em bucket privado, processado e associado a um Notebook; um utilizador diferente não consegue aceder ao ficheiro.

## Fase 4 — AI Assistant Geral

Tarefas:

1. Integrar assistant-ui com a variante Base UI compatível.
2. Integrar Vercel AI SDK e provider Gemini no servidor.
3. Criar Route Handler de chat com streaming.
4. Implementar General AI sem contexto de fontes.
5. Persistir threads e mensagens em Supabase.
6. Criar painel lateral contextual e página dedicada.
7. Criar gestão de erros, quota e ausência de API key.
8. Adicionar rate limit básico.

**Aceitação:** utilizador autenticado pode iniciar uma conversa, receber resposta em streaming, sair e regressar sem perder o histórico. Nenhuma chave de API aparece no bundle do browser.

## Fase 5 — Contextual AI e RAG

Tarefas:

1. Ativar pgvector.
2. Criar tabela `knowledge_chunks` com dimensão fixa validada.
3. Implementar adapter de embeddings.
4. Indexar fontes e páginas.
5. Criar função RPC de pesquisa vetorial com filtro de workspace.
6. Implementar modos General/Page/Notebook/Selected Sources.
7. Criar prompt de resposta baseada em fontes.
8. Persistir referências e citations.
9. Criar UI de citations com link para a origem.
10. Testar perguntas respondidas e não respondidas pelos documentos.

**Aceitação:** em contexto selecionado, a IA responde com citações rastreáveis; quando as fontes não contêm a resposta, reconhece a ausência de evidência; nunca devolve chunks de outro utilizador.

## Fase 6 — Study Room

Tarefas:

1. Criar Flashcard Decks e Flashcards.
2. Integrar TS-FSRS através de um adapter.
3. Implementar sessão de revisão e classificações.
4. Guardar estado e logs de revisão.
5. Criar geração de rascunhos de flashcards por IA.
6. Criar quizzes e tentativas.
7. Implementar feedback e correção.
8. Criar sessões de estudo com timer.

**Aceitação:** cartão revisto tem próxima data calculada; refresh não perde estado; quiz persiste respostas e resultado; atividade não é registada sem ação real.

## Fase 7 — Progress, Export e Hardening

Tarefas:

1. Criar activity events para eventos relevantes.
2. Construir dashboard de progresso semanal.
3. Criar histórico cronológico.
4. Adicionar exportação de notas e dados pessoais.
5. Implementar eliminação de conta/dados.
6. Rever acessibilidade e navegação por teclado.
7. Testar responsividade em mobile/tablet/desktop.
8. Fazer auditoria RLS, upload, API keys e permissões.
9. Rever performance e loading states.
10. Criar documentação final e instruções de deployment.

**Aceitação:** métricas derivam de eventos reais; dados podem ser exportados; fluxo de eliminação está documentado e testado; build e E2E passam.

---

# 13. Critérios de qualidade e testes

## 13.1. Testes técnicos obrigatórios

Em cada fase:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

Os scripts podem ser adicionados ao `package.json` durante o bootstrap. Se o projeto usar pnpm, manter pnpm de ponta a ponta e não misturar lockfiles.

## 13.2. Testes unitários

- validação de inputs;
- funções de chunking;
- parsing e normalização;
- transformação TipTap JSON → plain text;
- lógica de estado de aprendizagem;
- cálculo de métricas;
- adapter TS-FSRS;
- normalização de citations;
- permissões de tools de IA.

## 13.3. Testes E2E com Playwright

1. Registar utilizador e iniciar sessão.
2. Criar Notebook, pasta e página.
3. Escrever texto e confirmar autosave após refresh.
4. Fazer upload de um PDF e verificar processamento.
5. Abrir General AI e receber streaming.
6. Abrir Contextual AI e confirmar citações.
7. Gerar rascunho de flashcards e confirmar manualmente.
8. Completar uma revisão FSRS.
9. Completar um quiz.
10. Confirmar que Progress reflete as ações realizadas.
11. Testar acesso negado a dados de outro utilizador.

## 13.4. Acessibilidade

- suporte de teclado para menus e dialogs;
- focus ring visível;
- labels para inputs;
- semântica HTML correta;
- contraste WCAG 2.2 AA como objetivo;
- mensagens de erro associadas aos campos;
- estados não comunicados apenas por cor;
- respeitar `prefers-reduced-motion`.

## 13.5. Performance

- utilizar Server Components para leitura quando possível;
- lazy-load do editor e áreas de IA;
- paginar listas grandes;
- pesquisar com debounce;
- não carregar todo o conteúdo dos Notebooks na sidebar;
- limitar tamanho de anexos;
- manter respostas privadas fora de cache público;
- evitar estado global para dados que já vivem no Supabase.

---

# 14. Variáveis de ambiente

Criar `.env.example` sem valores reais:

```dotenv
NEXT_PUBLIC_APP_URL=http://localhost:3000

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

# Server-side only
GEMINI_API_KEY=
AI_PROVIDER=google
AI_MODEL=
GEMINI_EMBEDDING_MODEL=gemini-embedding-2
GEMINI_EMBEDDING_DIMENSIONS=768

# Optional server-side controls
AI_DAILY_REQUEST_LIMIT=60
MAX_SOURCE_FILE_BYTES=15728640
```

Notas:

- Confirmar os nomes de variáveis exigidos pelas versões atuais dos SDKs.
- Nunca preencher valores reais no `.env.example`.
- `GEMINI_API_KEY` não pode ter prefixo `NEXT_PUBLIC_`.
- O publishable key do Supabase é destinado a utilização pública, mas só é seguro com RLS corretamente configurado.
- Não adicionar service-role/secret key ao frontend.
- Não fazer commit de secrets.

---

# 15. Instruções específicas para Google AI Studio

## 15.1. Configuração inicial

1. Abrir Google AI Studio → Build Mode.
2. Nas definições da aplicação, escolher **Next.js** como framework.
3. Se começar de um repositório, importar o repositório Next.js preparado via GitHub.
4. Confirmar que o preview usa Next.js App Router e que o servidor Node arranca.
5. Configurar Supabase externamente e fornecer as variáveis através do sistema de secrets/env do ambiente.
6. Não aceitar a geração automática de Firebase como segunda base de dados. O backend definido neste documento é Supabase.
7. Manter sincronização GitHub para preservar o código e permitir revisão fora do AI Studio.

Google AI Studio Build Mode documenta geração de aplicações full-stack com runtime Node.js, npm packages e gestão de secrets. O suporte a Next.js foi também anunciado pela Google como uma opção de framework no Build Mode. Consultar as instruções atuais antes de iniciar, porque a interface e os nomes dos controlos podem mudar:

- https://ai.google.dev/gemini-api/docs/aistudio-build-mode
- https://blog.google/innovation-and-ai/technology/developers-tools/full-stack-vibe-coding-google-ai-studio/

## 15.2. Prompt de arranque para o agente

Utilizar o texto seguinte como primeira instrução, juntamente com este documento:

```text
Constrói o projeto descrito no documento PLANO_COMPLETO_STUDY_WORKSPACE.md.

Antes de escrever código:
1. Lê o documento completo.
2. Confirma que o framework configurado é Next.js com App Router, TypeScript e Tailwind CSS v4.
3. Inspeciona o repositório-base e identifica componentes existentes que podem ser reutilizados.
4. Confirma versões e peer dependencies das bibliotecas.
5. Apresenta uma breve auditoria: estrutura atual, componentes reaproveitáveis, dependências a remover e riscos de compatibilidade.

Depois implementa APENAS a Fase 0 e a Fase 1.

Regras obrigatórias:
- Supabase é o único backend de autenticação, base de dados e storage. Não criar Firebase/Firestore.
- Não utilizar Vite como framework principal.
- Não expor chaves secretas no browser.
- Não criar botões sem ação real. Quando uma funcionalidade pertencer a uma fase futura, mostrar um estado desativado/placeholder claramente identificado.
- Não inventar dados de produção; dados de demonstração devem estar isolados de dados reais.
- Manter a arquitetura modular por feature.
- Utilizar React Server Components por padrão e Client Components apenas quando necessários.
- Utilizar Base UI/shadcn para manter consistência com o repositório-base.
- Personalizar o visual de acordo com o design system deste documento; não manter aparência genérica do dashboard original.
- Preservar avisos de licença e adicionar THIRD_PARTY_NOTICES.md.
- No fim, executar lint, typecheck, testes e build. Corrigir os erros antes de declarar a fase concluída.

Entrega desta primeira execução:
- resumo da auditoria;
- estrutura de pastas criada;
- App Shell responsivo;
- sidebar e topbar;
- temas dark/light;
- páginas/estados vazios das rotas principais;
- integração Supabase SSR isolada;
- autenticação funcional;
- criação do workspace pessoal;
- políticas RLS iniciais testáveis;
- lista dos comandos executados e resultado dos testes.

Não avances para a Fase 2 até a Fase 1 estar estável e compilável.
```

## 15.3. Prompts de continuação por fase

Depois de aprovar a fase anterior, utilizar pedidos separados:

**Fase 2:**

```text
Implementa a Fase 2 — Knowledge Workspace do documento. Antes, revê o estado atual do código e as migrations já existentes. Implementa Notebooks, Folders, Pages, Tags, TipTap, autosave, estados de aprendizagem e pesquisa global. Mantém todos os fluxos já funcionais. Não simules persistência. Executa os testes e build no fim.
```

**Fase 3:**

```text
Implementa a Fase 3 — Library e Document Processing. Utiliza Supabase Storage privado com RLS, validação server-side, estados de processamento, parsers isolados e retry. Começa com PDF textual, TXT e Markdown. Não adicionar OCR. Testa isolamento entre utilizadores e download privado.
```

**Fase 4:**

```text
Implementa a Fase 4 — AI Assistant Geral. Usa assistant-ui e Vercel AI SDK com Gemini server-side. Implementa streaming, persistência própria das conversas, erros e rate limit. Não uses Assistant Cloud nem Firebase. Verifica que a API key não aparece no cliente.
```

**Fase 5:**

```text
Implementa a Fase 5 — Contextual AI e RAG. Indexa páginas e fontes autorizadas, usa pgvector, cria retrieval filtrado por workspace e citações reais. A IA deve admitir quando as fontes não respondem. Testa respostas com fontes e sem evidência, incluindo tentativas de acesso cross-user.
```

**Fase 6:**

```text
Implementa a Fase 6 — Study Room. Integra TS-FSRS através de adapter, cria decks, flashcards, revisão, quizzes e sessões. A IA só gera rascunhos até o utilizador confirmar. Testa persistência e agendamento.
```

**Fase 7:**

```text
Implementa a Fase 7 — Progress, Export e Hardening. Usa apenas eventos reais, adiciona exportação e eliminação de dados, revê RLS, acessibilidade, responsividade, performance e testes E2E. Não adicionar funcionalidades fora do âmbito do MVP.
```

---

# 16. Critérios para declarar a primeira versão completa

A primeira versão só pode ser considerada completa quando:

- [ ] O utilizador consegue registar-se, entrar e sair.
- [ ] Cada utilizador tem um workspace privado.
- [ ] Pode criar, renomear, arquivar e apagar Notebooks.
- [ ] Pode criar pastas, páginas e subpáginas.
- [ ] O editor TipTap suporta os blocos definidos.
- [ ] O autosave é fiável e apresenta estados claros.
- [ ] A Library faz upload privado e processa formatos suportados.
- [ ] A IA geral funciona por streaming.
- [ ] O histórico das conversas é persistente.
- [ ] A IA contextual pesquisa apenas no contexto autorizado.
- [ ] As respostas contextuais apresentam citações navegáveis.
- [ ] É possível gerar, editar e guardar flashcards.
- [ ] O sistema agenda revisões através de FSRS.
- [ ] É possível criar e realizar quizzes.
- [ ] As sessões de estudo são registadas de forma explícita.
- [ ] Progress apresenta métricas derivadas de atividade real.
- [ ] Existe exportação de conteúdo pessoal.
- [ ] RLS e Storage policies impedem acesso entre utilizadores.
- [ ] A UI funciona em desktop, tablet e mobile.
- [ ] `lint`, `typecheck`, testes e `build` passam.
- [ ] Não existem botões principais sem implementação.

---

# 17. Riscos e decisões técnicas que exigem validação

| Risco | Mitigação |
|---|---|
| Incompatibilidade React 19/Next 16 com UI de terceiros | Instalar por etapas; verificar peer dependencies; fallback com Base UI |
| Tiptap UI Components com suporte incompleto a frameworks recentes | Usar primeiro Tiptap core; testar cada componente e construir toolbar própria se necessário |
| `@supabase/ssr` em beta | Isolar integração e seguir documentação atual |
| `ts-fsrs` v6 exigir Node >=24 | Verificar `process.version`; manter adapter e versão compatível |
| Custos/limites de Gemini e Storage | Usage logs, rate limit e limites de ficheiros |
| Documentos demasiado grandes | Limite de upload, processamento em lotes e retry |
| Respostas RAG sem evidência | Threshold, citações, instrução de abstenção e testes |
| Exposição de documentos privados | RLS, bucket privado, signed URLs curtas e testes cross-user |
| Crescimento excessivo do bundle | Lazy loading de editor, chat e charts |
| AI Studio criar arquitetura duplicada | Prompt explícito para Next.js + Supabase apenas; rever diffs e package.json |

---

# 18. Fontes oficiais e repositórios consultados

As referências seguintes foram consultadas para preparar este plano. Consultar novamente no momento da implementação, pois versões, limites e APIs podem mudar.

## Base Next.js e UI

- [Shadcn Dashboard — Next.js Starter](https://github.com/shadcndashboard/next-shadcn-dashboard)
- [Shadcn Dashboard — MIT License](https://github.com/shadcndashboard/next-shadcn-dashboard/blob/main/LICENSE)
- [Next.js App Router](https://nextjs.org/docs/app)
- [Next.js Proxy convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [Next.js 16 Upgrade Guide](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [shadcn/ui](https://ui.shadcn.com/)

## Editor

- [Tiptap Core](https://github.com/ueberdosis/tiptap)
- [Tiptap UI Components](https://github.com/ueberdosis/tiptap-ui-components)
- [Tiptap UI Components — License and compatibility notes](https://tiptap.dev/docs/ui-components/getting-started/overview)
- [Tiptap with Next.js](https://tiptap.dev/docs/editor/getting-started/install/nextjs)
- [Tiptap UI Components for Next.js](https://tiptap.dev/docs/ui-components/install/next)

## AI chat

- [assistant-ui repository](https://github.com/assistant-ui/assistant-ui)
- [assistant-ui documentation](https://www.assistant-ui.com/docs)
- [assistant-ui AI SDK Runtime](https://www.assistant-ui.com/docs/runtimes/ai-sdk/overview)
- [Vercel AI SDK](https://ai-sdk.dev/docs/introduction)
- [AI SDK Google Provider](https://ai-sdk.dev/providers/ai-sdk-providers/google-generative-ai)

## Repetição espaçada

- [ts-fsrs repository](https://github.com/open-spaced-repetition/ts-fsrs)
- [ts-fsrs documentation](https://open-spaced-repetition.github.io/ts-fsrs/)

## Supabase

- [Supabase Next.js Auth Quickstart](https://supabase.com/docs/guides/auth/quickstarts/nextjs)
- [Supabase SSR](https://supabase.com/docs/guides/auth/server-side)
- [Supabase AI & Vectors](https://supabase.com/docs/guides/ai)
- [Supabase Vector Columns](https://supabase.com/docs/guides/ai/vector-columns)
- [Supabase Semantic Search](https://supabase.com/docs/guides/ai/semantic-search)
- [Supabase Next.js Vector Search Example](https://supabase.com/docs/guides/ai/examples/nextjs-vector-search)
- [Supabase Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control)
- [Supabase Storage File Limits](https://supabase.com/docs/guides/storage/uploads/file-limits)
- [Supabase Edge Function Limits](https://supabase.com/docs/guides/functions/limits)

## Google AI Studio e embeddings

- [Google AI Studio Build Mode](https://ai.google.dev/gemini-api/docs/aistudio-build-mode)
- [Google announcement: Next.js support in AI Studio](https://blog.google/innovation-and-ai/technology/developers-tools/full-stack-vibe-coding-google-ai-studio/)
- [Gemini Embedding 2](https://deepmind.google/models/gemini/embedding/)
- [Google Embedding Task Types](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/embeddings/task-types)

---

# 19. Direção final

O produto deve ser tratado como um **workspace de aprendizagem pessoal**, não como um conjunto de ferramentas soltas.

A experiência central é:

**Organizar → Estudar → Registar → Compreender → Praticar → Rever → Acompanhar.**

O Notebook é a memória do estudante. A Library guarda as fontes. A IA ajuda a compreender e relacionar informação. A Study Room transforma conhecimento em prática. Progress mostra a evolução real.

A primeira versão deve ser pequena o suficiente para ser terminada, mas completa o suficiente para ser utilizada diariamente. A qualidade do editor, a fiabilidade do autosave, a privacidade dos dados e a utilidade do assistente contextual têm prioridade sobre funcionalidades decorativas.
