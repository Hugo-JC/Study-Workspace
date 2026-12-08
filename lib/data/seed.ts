import { buildKnowledgeChunks, tiptapJsonToPlainText } from '@/lib/documents/chunking';
import { createInitialFSRSState } from '@/lib/fsrs/adapter';
import type {
  Page,
  Source,
  TipTapNode,
  WorkspaceSnapshot,
} from '@/types/workspace';

export const SEED_ANCHOR_MS = Date.UTC(2026, 10, 27, 9, 0, 0);

export function createEmptyWorkspace(): WorkspaceSnapshot {
  const nowIso = new Date(SEED_ANCHOR_MS).toISOString();
  const workspaceId = 'ws-personal-01';
  const userId = 'user-local-01';

  return {
    profile: {
      id: userId,
      display_name: 'Visitante',
      email: '',
      locale: 'pt',
      created_at: nowIso,
    },
    workspace: {
      id: workspaceId,
      owner_id: userId,
      name: 'O Meu Workspace',
      created_at: nowIso,
      updated_at: nowIso,
    },
    notebooks: [],
    folders: [],
    pages: [],
    quickNotes: [],
    sources: [],
    chunks: [],
    threads: [],
    messages: [],
    decks: [],
    flashcards: [],
    reviewLogs: [],
    quizzes: [],
    quizQuestions: [],
    quizAttempts: [],
    studySessions: [],
    activityEvents: [],
    settings: {
      theme: 'dark',
      locale: 'pt',
      confirmAIDrafts: true,
      defaultContextMode: 'general',
      dailyReviewGoal: 20,
    },
    lastVisitedPageId: null,
  };
}

export function createSeedWorkspace(): WorkspaceSnapshot {
  const now = new Date(SEED_ANCHOR_MS);
  const iso = (hoursAgo: number) =>
    new Date(now.getTime() - hoursAgo * 3600 * 1000).toISOString();

  const workspaceId = 'ws-personal-01';
  const userId = 'user-local-01';

  const page1Doc: TipTapNode = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'Introdução à Cibersegurança e Tríade CIA' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'A segurança da informação assenta em três pilares fundamentais conhecidos como ',
          },
          { type: 'text', text: 'Tríade CIA', marks: [{ type: 'bold' }] },
          {
            type: 'text',
            text: ': Confidencialidade, Integridade e Disponibilidade.',
          },
        ],
      },
      {
        type: 'callout',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Regra prática: cada controlo de segurança deve proteger pelo menos um dos pilares sem degradar excessivamente a usabilidade.',
              },
            ],
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Checklist de revisão rápida' }],
      },
      {
        type: 'taskList',
        content: [
          {
            type: 'taskItem',
            attrs: { checked: true },
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'Distinguir autenticação (quem és) de autorização (o que podes fazer)',
                  },
                ],
              },
            ],
          },
          {
            type: 'taskItem',
            attrs: { checked: false },
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'Rever o princípio do menor privilégio em políticas de acesso',
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [
              {
                type: 'tableHeader',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Pilar' }] }],
              },
              {
                type: 'tableHeader',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mecanismo Típico' }] }],
              },
            ],
          },
          {
            type: 'tableRow',
            content: [
              {
                type: 'tableCell',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Confidencialidade' }] }],
              },
              {
                type: 'tableCell',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Cifragem AES-256 / TLS 1.3' }] }],
              },
            ],
          },
          {
            type: 'tableRow',
            content: [
              {
                type: 'tableCell',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Integridade' }] }],
              },
              {
                type: 'tableCell',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Funções hash SHA-256 / Assinaturas' }] }],
              },
            ],
          },
        ],
      },
    ],
  };

  const page2Doc: TipTapNode = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'Handshake TLS 1.3 e Forward Secrecy' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'O TLS 1.3 (RFC 8446) reduziu o handshake inicial para ',
          },
          { type: 'text', text: '1-RTT', marks: [{ type: 'code' }] },
          {
            type: 'text',
            text: ' e tornou obrigatório o uso de troca de chaves efémera (ECDHE), garantindo Perfect Forward Secrecy.',
          },
        ],
      },
      {
        type: 'codeBlock',
        attrs: { language: 'text' },
        content: [
          {
            type: 'text',
            text: 'Cliente -> ClientHello + KeyShare (x25519)\nServidor -> ServerHello + KeyShare + Certificate + Finished\nCliente -> Finished + Dados da Aplicação',
          },
        ],
      },
      {
        type: 'blockquote',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Mesmo que a chave privada do servidor seja comprometida no futuro, sessões anteriores permanecem seguras graças às chaves efémeras de sessão.',
              },
            ],
          },
        ],
      },
    ],
  };

  const page3Doc: TipTapNode = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'Árvores Binárias de Pesquisa (BST)' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Numa BST, todos os nós da subárvore esquerda têm chaves menores que a raiz e todos os nós da subárvore direita têm chaves maiores.',
          },
        ],
      },
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Pesquisa média: O(log n) em árvores balanceadas (AVL / Red-Black).' }],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Pior caso sem balanceamento: O(n), degenerando numa lista ligada.' }],
              },
            ],
          },
        ],
      },
    ],
  };

  const pages: Page[] = [
    {
      id: 'page-cia-01',
      notebook_id: 'nb-cyber-01',
      folder_id: 'fld-fund-01',
      parent_page_id: null,
      title: 'Introdução à Cibersegurança',
      content_json: page1Doc,
      content_text: tiptapJsonToPlainText(page1Doc),
      learning_status: 'learning',
      tags: ['fundamentos', 'cia'],
      is_favorite: true,
      sort_order: 0,
      version: 1,
      created_at: iso(48),
      updated_at: iso(3),
    },
    {
      id: 'page-tls-02',
      notebook_id: 'nb-cyber-01',
      folder_id: 'fld-crypto-02',
      parent_page_id: null,
      title: 'Handshake TLS 1.3',
      content_json: page2Doc,
      content_text: tiptapJsonToPlainText(page2Doc),
      learning_status: 'review',
      tags: ['redes', 'tls'],
      is_favorite: false,
      sort_order: 1,
      version: 1,
      created_at: iso(36),
      updated_at: iso(8),
    },
    {
      id: 'page-bst-03',
      notebook_id: 'nb-dsa-02',
      folder_id: null,
      parent_page_id: null,
      title: 'Árvores Binárias de Pesquisa',
      content_json: page3Doc,
      content_text: tiptapJsonToPlainText(page3Doc),
      learning_status: 'learned',
      tags: ['algoritmos', 'estruturas'],
      is_favorite: false,
      sort_order: 0,
      version: 1,
      created_at: iso(72),
      updated_at: iso(18),
    },
  ];

  const source1Text = [
    '# Resumo Técnico: TLS 1.3 (RFC 8446)',
    '',
    'O TLS 1.3 simplifica o estabelecimento de ligações seguras na Web ao eliminar negociações antigas vulneráveis como RC4, SHA-1, CBC e RSA estático.',
    '',
    'Principais melhorias:',
    '1. Handshake em 1-RTT: o cliente envia logo o seu KeyShare no ClientHello, poupando uma viagem completa de rede.',
    '2. Perfect Forward Secrecy obrigatório: todas as trocas de chave utilizam Diffie-Hellman efémero (ECDHE ou DHE).',
    '3. Cifragem do certificado do servidor: após o ServerHello, praticamente todo o handshake segue cifrado, protegendo metadados e identidades.',
  ].join('\n');

  const source2Text = [
    'Guia Rápido de Complexidade Assintótica (Big-O)',
    '',
    'O(1) - Acesso direto por índice em array ou tabela de dispersão sem colisões.',
    'O(log n) - Pesquisa binária ou operações numa árvore AVL balanceada.',
    'O(n) - Travessia linear de uma lista ou vetor.',
    'O(n log n) - Algoritmos eficientes de ordenação como Merge Sort e Timsort.',
    'O(n^2) - Comparação de todos os pares possíveis (ex.: Bubble Sort).',
  ].join('\n');

  const sources: Source[] = [
    {
      id: 'src-tls-01',
      workspace_id: workspaceId,
      title: 'Guia_TLS_1_3.md',
      source_type: 'md',
      storage_path: `${userId}/src-tls-01/Guia_TLS_1_3.md`,
      mime_type: 'text/markdown',
      size_bytes: source1Text.length,
      processing_status: 'ready',
      processing_error: null,
      extracted_text: source1Text,
      page_count: 1,
      ai_enabled: true,
      notebook_ids: ['nb-cyber-01'],
      created_at: iso(30),
      updated_at: iso(30),
    },
    {
      id: 'src-bigo-02',
      workspace_id: workspaceId,
      title: 'Resumo_Complexidade_Assintotica.txt',
      source_type: 'txt',
      storage_path: `${userId}/src-bigo-02/Resumo_Complexidade_Assintotica.txt`,
      mime_type: 'text/plain',
      size_bytes: source2Text.length,
      processing_status: 'ready',
      processing_error: null,
      extracted_text: source2Text,
      page_count: 1,
      ai_enabled: true,
      notebook_ids: ['nb-dsa-02'],
      created_at: iso(60),
      updated_at: iso(60),
    },
  ];

  const chunks = [
    ...pages.flatMap((p) =>
      buildKnowledgeChunks({
        workspaceId,
        originType: 'page',
        originId: p.id,
        title: p.title,
        text: p.content_text,
        notebookId: p.notebook_id,
      })
    ),
    ...sources.flatMap((s) =>
      buildKnowledgeChunks({
        workspaceId,
        originType: 'source',
        originId: s.id,
        title: s.title,
        text: s.extracted_text,
        notebookId: s.notebook_ids[0],
      })
    ),
  ];

  const cardBaseState = createInitialFSRSState(new Date(now.getTime() - 3600 * 1000));

  return {
    profile: {
      id: userId,
      display_name: 'Estudante',
      email: 'estudante@workspace.local',
      locale: 'pt',
      created_at: iso(96),
    },
    workspace: {
      id: workspaceId,
      owner_id: userId,
      name: 'O Meu Workspace',
      created_at: iso(96),
      updated_at: iso(3),
    },
    notebooks: [
      {
        id: 'nb-cyber-01',
        workspace_id: workspaceId,
        title: 'Cibersegurança',
        description: 'Fundamentos de segurança, protocolos de rede e criptografia aplicada.',
        icon: 'Shield',
        color: '#3B82F6',
        is_favorite: true,
        archived_at: null,
        created_at: iso(90),
        updated_at: iso(3),
      },
      {
        id: 'nb-dsa-02',
        workspace_id: workspaceId,
        title: 'Estruturas de Dados',
        description: 'Complexidade assintótica, árvores, grafos e algoritmos clássicos.',
        icon: 'GitBranch',
        color: '#22C55E',
        is_favorite: false,
        archived_at: null,
        created_at: iso(80),
        updated_at: iso(18),
      },
    ],
    folders: [
      {
        id: 'fld-fund-01',
        notebook_id: 'nb-cyber-01',
        parent_folder_id: null,
        name: 'Fundamentos',
        sort_order: 0,
        created_at: iso(88),
        updated_at: iso(88),
      },
      {
        id: 'fld-crypto-02',
        notebook_id: 'nb-cyber-01',
        parent_folder_id: null,
        name: 'Criptografia e Redes',
        sort_order: 1,
        created_at: iso(86),
        updated_at: iso(86),
      },
    ],
    pages,
    quickNotes: [],
    sources,
    chunks,
    threads: [
      {
        id: 'thread-welcome-01',
        workspace_id: workspaceId,
        title: 'Resumo sobre TLS 1.3',
        context_mode: 'notebook',
        context_refs: { notebookId: 'nb-cyber-01' },
        created_at: iso(10),
        updated_at: iso(10),
      },
    ],
    messages: [
      {
        id: 'msg-01',
        thread_id: 'thread-welcome-01',
        role: 'user',
        content: 'Quais são as principais vantagens do TLS 1.3 face às versões anteriores?',
        citations: [],
        created_at: iso(10),
      },
      {
        id: 'msg-02',
        thread_id: 'thread-welcome-01',
        role: 'assistant',
        content:
          'Com base nas tuas fontes de **Cibersegurança**, o TLS 1.3 introduz três melhorias centrais:\n\n- **Handshake em 1-RTT:** reduz a latência inicial ao enviar o `KeyShare` logo no `ClientHello` [Fonte 1].\n- **Perfect Forward Secrecy obrigatório:** exige troca de chaves efémera (`ECDHE`), protegendo sessões passadas mesmo que a chave do servidor seja comprometida [Fonte 2].\n- **Remoção de cifras obsoletas:** elimina RC4, SHA-1, CBC e RSA estático e cifra o certificado do servidor [Fonte 1].',
        citations: [
          {
            id: 'cit-1',
            origin_type: 'source',
            origin_id: 'src-tls-01',
            title: 'Guia_TLS_1_3.md',
            snippet: 'O TLS 1.3 simplifica o estabelecimento de ligações seguras na Web...',
          },
          {
            id: 'cit-2',
            origin_type: 'page',
            origin_id: 'page-tls-02',
            title: 'Handshake TLS 1.3',
            snippet: 'O TLS 1.3 (RFC 8446) reduziu o handshake inicial para 1-RTT...',
          },
        ],
        knowledge_basis: 'sources',
        model: 'gemini-4-hydrogen',
        created_at: iso(10),
      },
    ],
    decks: [
      {
        id: 'deck-cyber-01',
        workspace_id: workspaceId,
        notebook_id: 'nb-cyber-01',
        title: 'Fundamentos de Cibersegurança',
        description: 'Cartões essenciais sobre Tríade CIA e TLS 1.3.',
        created_at: iso(40),
        updated_at: iso(12),
      },
    ],
    flashcards: [
      {
        id: 'fc-01',
        deck_id: 'deck-cyber-01',
        front: 'O que significa a sigla CIA na segurança da informação?',
        back: 'Confidencialidade, Integridade e Disponibilidade (Confidentiality, Integrity, Availability).',
        source_page_id: 'page-cia-01',
        fsrs_state: cardBaseState,
        due_at: iso(1),
        archived: false,
        created_at: iso(40),
        updated_at: iso(40),
      },
      {
        id: 'fc-02',
        deck_id: 'deck-cyber-01',
        front: 'Quantos round-trips (RTT) demora o handshake padrão do TLS 1.3?',
        back: '1-RTT, porque o cliente envia o KeyShare logo no ClientHello.',
        source_page_id: 'page-tls-02',
        fsrs_state: cardBaseState,
        due_at: iso(1),
        archived: false,
        created_at: iso(35),
        updated_at: iso(35),
      },
      {
        id: 'fc-03',
        deck_id: 'deck-cyber-01',
        front: 'Porque é que o TLS 1.3 exige troca de chaves efémera (ECDHE)?',
        back: 'Para garantir Perfect Forward Secrecy: sessões passadas permanecem seguras mesmo se a chave privada do servidor for comprometida.',
        source_page_id: 'page-tls-02',
        fsrs_state: cardBaseState,
        due_at: iso(1),
        archived: false,
        created_at: iso(34),
        updated_at: iso(34),
      },
    ],
    reviewLogs: [
      {
        id: 'rev-seed-01',
        flashcard_id: 'fc-01',
        rating: 'good',
        reviewed_at: iso(26),
        elapsed_days: 0,
        scheduled_days: 1,
      },
    ],
    quizzes: [
      {
        id: 'quiz-cyber-01',
        workspace_id: workspaceId,
        notebook_id: 'nb-cyber-01',
        title: 'Verificação: Tríade CIA e TLS 1.3',
        source_refs: [
          { type: 'page', id: 'page-cia-01', title: 'Introdução à Cibersegurança' },
          { type: 'page', id: 'page-tls-02', title: 'Handshake TLS 1.3' },
        ],
        created_at: iso(24),
        updated_at: iso(24),
      },
    ],
    quizQuestions: [
      {
        id: 'qq-01',
        quiz_id: 'quiz-cyber-01',
        question_type: 'multiple_choice',
        prompt: 'Qual mecanismo garante diretamente a Integridade dos dados?',
        options: [
          'Funções hash criptográficas como SHA-256',
          'Compressão ZIP sem palavra-passe',
          'Redundância de fontes de alimentação',
          'Ocultação do endereço IP',
        ],
        answer_key: 'Funções hash criptográficas como SHA-256',
        explanation:
          'As funções hash criptográficas detetam qualquer alteração nos dados originais.',
        sort_order: 0,
      },
      {
        id: 'qq-02',
        quiz_id: 'quiz-cyber-01',
        question_type: 'true_false',
        prompt: 'O TLS 1.3 ainda permite a cifra RC4 por razões de compatibilidade.',
        options: ['Verdadeiro', 'Falso'],
        answer_key: 'Falso',
        explanation:
          'O TLS 1.3 removeu cifras obsoletas e inseguras como RC4, SHA-1 e RSA estático.',
        sort_order: 1,
      },
      {
        id: 'qq-03',
        quiz_id: 'quiz-cyber-01',
        question_type: 'short_answer',
        prompt: 'Qual propriedade garante que chaves antigas não são decifradas se a chave do servidor vazar?',
        options: [],
        answer_key: 'Perfect Forward Secrecy',
        explanation:
          'Perfect Forward Secrecy (PFS) assegura que cada sessão usa chaves efémeras independentes.',
        sort_order: 2,
      },
    ],
    quizAttempts: [
      {
        id: 'qa-01',
        quiz_id: 'quiz-cyber-01',
        score: 100,
        answers: [],
        started_at: iso(20),
        completed_at: iso(20),
      },
    ],
    studySessions: [
      {
        id: 'sess-01',
        workspace_id: workspaceId,
        notebook_id: 'nb-cyber-01',
        page_id: 'page-cia-01',
        started_at: iso(26),
        ended_at: iso(25.5),
        duration_seconds: 1800,
        status: 'completed',
      },
      {
        id: 'sess-02',
        workspace_id: workspaceId,
        notebook_id: 'nb-dsa-02',
        page_id: 'page-bst-03',
        started_at: iso(50),
        ended_at: iso(49.25),
        duration_seconds: 2700,
        status: 'completed',
      },
    ],
    activityEvents: [
      {
        id: 'ev-01',
        workspace_id: workspaceId,
        event_type: 'page_updated',
        entity_type: 'page',
        entity_id: 'page-cia-01',
        title: 'Introdução à Cibersegurança',
        metadata: { notebook: 'Cibersegurança' },
        created_at: iso(3),
      },
      {
        id: 'ev-02',
        workspace_id: workspaceId,
        event_type: 'quiz_completed',
        entity_type: 'quiz',
        entity_id: 'quiz-cyber-01',
        title: 'Verificação: Tríade CIA e TLS 1.3',
        metadata: { score: 100 },
        created_at: iso(20),
      },
      {
        id: 'ev-03',
        workspace_id: workspaceId,
        event_type: 'study_session_completed',
        entity_type: 'study_session',
        entity_id: 'sess-01',
        title: 'Sessão de estudo em Cibersegurança',
        metadata: { minutes: 30 },
        created_at: iso(25.5),
      },
      {
        id: 'ev-04',
        workspace_id: workspaceId,
        event_type: 'source_uploaded',
        entity_type: 'source',
        entity_id: 'src-tls-01',
        title: 'Guia_TLS_1_3.md',
        metadata: { type: 'md' },
        created_at: iso(30),
      },
    ],
    settings: {
      theme: 'dark',
      locale: 'pt',
      confirmAIDrafts: true,
      defaultContextMode: 'general',
      dailyReviewGoal: 20,
    },
    lastVisitedPageId: 'page-cia-01',
  };
}
