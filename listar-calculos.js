// netlify/functions/listar-calculos.js
//
// Lista só os cálculos do usuário autenticado (prefixo da chave = seu id).
const { getStore } = require('@netlify/blobs');

exports.handler = async (event, context) => {
  const user = context.clientContext && context.clientContext.user;
  if (!user) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Não autenticado' }) };
  }

  try {
    const store = getStore('calculos-pmp');
    const { blobs } = await store.list({ prefix: `${user.sub}/` });

    const registros = await Promise.all(
      blobs.map(b => store.get(b.key, { type: 'json' }))
    );

    registros.sort((a, b) => (b && b.criadoEm || '').localeCompare((a && a.criadoEm) || ''));

    return { statusCode: 200, body: JSON.stringify({ registros }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: 'Falha ao listar', detalhe: String(err) }) };
  }
};
