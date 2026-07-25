# Calculadora de retorno · PMP (Fixara)

Site estático (HTML/CSS/JS puro, sem build) que calcula economia anual, payback,
TIR e VPL comparando um processo atual x um processo proposto — mesma lógica da
planilha `ANALISE DE CUSTOS`, generalizada para qualquer aplicação.

Login e múltiplos usuários via **Netlify Identity** (grátis, incluso no plano
Free do Netlify). Cada pessoa — André, Sergio, e depois cada cliente — tem sua
própria conta. Isso já nasce pronto pra fase 2 (clientes acessando direto): não
precisa mexer no código quando for convidar o primeiro cliente, só convidar
pelo painel.

Cada cálculo pode ser salvo e recuperado depois, isolado por usuário — ninguém
vê o cálculo de outra conta. Isso usa duas peças do Netlify que também são
gratuitas no mesmo plano: **Functions** (roda a lógica de salvar/listar/apagar
no servidor) e **Blobs** (guarda os dados). Nenhum serviço externo, nenhum
cartão de crédito, nenhuma conta nova além da que você já vai criar no Netlify.

## Estrutura

```
index.html                        → portão de login + formulário + resultados + lista de salvos
style.css                         → identidade visual
app.js                            → login, motor de cálculo, salvar/listar/carregar/apagar
netlify.toml                      → configuração de deploy (site + funções)
package.json                      → dependência da função (@netlify/blobs)
netlify/functions/save-calculo.js       → salva um cálculo do usuário logado
netlify/functions/listar-calculos.js    → lista os cálculos do usuário logado
netlify/functions/apagar-calculo.js     → apaga um cálculo do usuário logado
assets/                           → logo Fixara
```

## Passo a passo pra colocar no ar (gratuito)

### 1. Subir pro GitHub
Crie um repositório novo (pode ser privado) e suba esses arquivos:
```
git init
git add .
git commit -m "Calculadora PMP"
git branch -M main
git remote add origin <url-do-seu-repositorio>
git push -u origin main
```

### 2. Conectar no Netlify
1. Entre em [app.netlify.com](https://app.netlify.com) com sua conta (ou crie uma, é grátis).
2. **Add new site → Import an existing project → GitHub** e selecione o repositório.
3. Build command: deixe em branco. Publish directory: `.` (já está no `netlify.toml`).
4. Deploy. Em poucos segundos o site fica no ar em algo como `nome-aleatorio.netlify.app`
   (dá pra trocar o subdomínio ou apontar um domínio próprio depois, de graça, em
   **Site settings → Domain management**).

### 3. Ativar o login (Netlify Identity)
1. No painel do site: **Site settings → Identity → Enable Identity**.
2. Em **Registration**, mude de "Open" para **Invite only** — assim só quem vocês
   convidarem consegue criar conta. Isso resolve o "login e senha" sem precisar
   escrever nenhum backend.
3. Em **Identity → Invite users**, adicione o e-mail do André e do Sergio. Cada um
   recebe um e-mail, define a própria senha, e pronto.
4. Quando for a hora de liberar pra um cliente: mesma tela, mesmo passo — convida
   o e-mail do cliente. Nenhuma mudança no código.

### 4. Testar
Abra a URL do site, clique em **Entrar**, faça login com o convite recebido por
e-mail. O formulário aparece, você preenche processo atual x proposto, clica em
**Calcular economia** e vê o resultado (dá pra clicar em **Imprimir / exportar PDF**
pra levar algo físico pra reunião).

### 5. Salvar um cálculo
Depois de calcular, aparece o botão **Salvar cálculo**. Ele grava o formulário
inteiro e o resultado, associado a quem está logado. A lista **Cálculos salvos**,
no topo da página, mostra tudo que essa conta já salvou, com botões pra
**Carregar** (repreenche o formulário e recalcula na hora) ou **Apagar**.

Não precisa configurar nada além do que já está no `netlify.toml` e no
`package.json` — o Netlify detecta a pasta `netlify/functions` sozinho e instala
a dependência (`@netlify/blobs`) no deploy. Só não funciona se você abrir o
`index.html` direto no navegador (arquivo local): login e salvar só existem no
site publicado, porque dependem do servidor do Netlify.

## Colocar no endereço da Fixara (fixara.com.br), sem pagar por domínio novo

Recomendo um **subdomínio**, por exemplo `pmp.fixara.com.br` ou
`calculadora.fixara.com.br` — não `fixara.com.br/calculadoraderoi` (subpasta).
Motivo:

- Um subdomínio funciona **independente da tecnologia que hospeda o
  fixara.com.br hoje** (WordPress, Wix, qualquer coisa). Você só adiciona um
  registro CNAME no DNS do domínio (onde quer que ele esteja registrado — pela
  Registro.br, normalmente, pra um `.com.br`) apontando pro Netlify, e configura
  isso de graça em **Site settings → Domain management → Add a domain** no
  painel. SSL é automático e também grátis. Não precisa comprar nada novo: o
  domínio `fixara.com.br` já é de vocês, um subdomínio é só um registro de DNS.
- Uma **subpasta** (`fixara.com.br/calculadoraderoi`) exigiria que o mesmo
  servidor que serve o site principal soubesse redirecionar aquele caminho
  específico pra este outro app — o que só é simples e gratuito se o
  fixara.com.br **já estiver hospedado no próprio Netlify**. Se ele estiver em
  hospedagem tradicional (cPanel, WordPress etc.), fazer isso normalmente exige
  mexer no servidor principal, o que é mais arriscado (pode afetar o site que já
  está no ar) e nem sempre é gratuito, dependendo do plano de hospedagem.

Se me disser o que hospeda o fixara.com.br hoje, confirmo se a subpasta também
seria viável de graça — mas o subdomínio funciona garantidamente, sem custo e
sem mexer no site atual, então é o caminho que eu seguiria.

## O que ainda não está aqui (próximos passos possíveis)
- Múltiplas aplicações somadas numa mesma visita (hoje é uma aplicação por vez,
  como combinado).
- Editar um cálculo já salvo (hoje "Salvar" sempre cria um novo registro; dá
  pra apagar os antigos pela lista).
- Domínio próprio configurado (veja a seção acima).
