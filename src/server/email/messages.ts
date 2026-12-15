/* Textes des e-mails. Aucun ne contient de mot de passe ni de donnée du CV. */
const SIGN = '\n\n— SmartCV AI';

export const codeMail = (kind: 'email-verification' | 'forget-password' | 'change-email' | 'sign-in', code: string) => {
  const subject = { 'email-verification': 'Confirmez votre adresse e-mail', 'forget-password': 'Réinitialisez votre mot de passe', 'change-email': 'Confirmez votre nouvelle adresse', 'sign-in': 'Votre code de connexion' }[kind];
  return { subject, text: `Votre code : ${code}\n\nIl est valable 10 minutes et ne sert qu’une fois. Ne le communiquez à personne.\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce message.${SIGN}` };
};

export const existingAccountMail = () => ({
  subject: 'Vous avez déjà un compte',
  text: `Une inscription vient d’être demandée avec votre adresse, qui est déjà associée à un compte.\nSi c’est vous, connectez-vous ou utilisez « Mot de passe oublié ». Sinon, ignorez ce message.${SIGN}`,
});

export const noticeMail = (what: string) => ({
  subject: 'Sécurité de votre compte',
  text: `${what}\n\nSi vous n’êtes pas à l’origine de ce changement, réinitialisez votre mot de passe immédiatement.${SIGN}`,
});

/* Rappel d'une relance ou d'un entretien. Ni notes, ni recruteur, ni offre : seulement de quoi agir, et le moyen de se désabonner. */
export const reminderMail = (notice: { subject: string; lines: string[] }, openUrl: string, unsubscribeUrl: string) => ({
  subject: notice.subject,
  text: `${notice.lines.join('\n')}\n\nOuvrir la candidature : ${openUrl}\n\nVous recevez ce rappel parce que vous l’avez demandé dans Profil → Notifications.\nNe plus recevoir de rappels : ${unsubscribeUrl}${SIGN}`,
});
