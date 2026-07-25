// netlify/functions/apagar-calculo.js
const { getStore } = require('@netlify/blobs');

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Método não permitido' }) };
  }

  const user = context.clientContext && context.clientContext.user;
  if (!user) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Não autenticado' }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (err) {
    return { statusCode: 400, body: JSON.stringify({ error: 'JSON inválido' }) };
  }

  if (!payload.id) {
    return { statusCode: 400, body: JSON.stringify({ error: 'id obrigatório' }) };
  }

  try {
    const store = getStore('calculos-pmp');
    await store.delete(`${user.sub}/${payload.id}`);
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: 'Falha ao apagar', detalhe: String(err) }) };
  }

  return { statusCode: 200, body: JSON.stringify({ ok: true }) };
};
