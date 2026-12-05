export async function sendInvitationEmail({ to, projectTitle, inviter, invitationId }: { to: string; projectTitle: string; inviter: string; invitationId: string }): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const domain = process.env.RESEND_EMAIL_DOMAIN;
  if (!apiKey || !domain) return false;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `shared-invitation-${invitationId}` },
      body: JSON.stringify({
        from: `Study Workspace <convites@${domain}>`,
        to: [to],
        subject: 'Recebeste um convite no Study Workspace',
        text: `${inviter} convidou-te para colaborar no projeto "${projectTitle}". Inicia sessão no Study Workspace e abre as notificações para aceitares ou recusares o convite.`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
