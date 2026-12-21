# Apenas no banco descartável do runner de captura.
account = Account.find_by!(name: 'Acme Inc')
pilot = User.find_by!(email: 'john@acme.inc')
inbox = account.inboxes.find_by!(name: 'Acme Support')
conversation = account.conversations.find_by!(inbox: inbox, assignee: pilot)

other = User.new(name: 'Agente sintético', email: 'outro@exemplo.test', password: 'Password1!')
other.skip_confirmation!
other.save!
AccountUser.create!(account: account, user: other, role: :agent)
InboxMember.create!(user: other, inbox: inbox)

other_contact_inbox = ContactInboxWithContactBuilder.new(
  source_id: other.id,
  inbox: inbox,
  hmac_verified: true,
  contact_attributes: { name: 'Contato fictício', email: 'contato@exemplo.test' }
).perform
other_conversation = Conversation.create!(
  account: account,
  inbox: inbox,
  status: :open,
  assignee: other,
  contact: other_contact_inbox.contact,
  contact_inbox: other_contact_inbox,
  additional_attributes: {}
)
Message.create!(
  content: 'Mensagem sintética para conferir a tela',
  account: account,
  inbox: inbox,
  conversation: other_conversation,
  sender: other_contact_inbox.contact,
  message_type: :incoming
)

DashboardApp.create!(
  account: account,
  user: pilot,
  title: 'Guia da conversa',
  inbox_ids: [inbox.id],
  content: [{ type: 'frame', url: "http://127.0.0.1:5050/guia-sintetico.html?piloto_id=#{pilot.id}" }]
)

File.write('tmp/coesa-guia-conversa-id', conversation.id.to_s)
File.write('tmp/coesa-guia-conversa-fora-id', other_conversation.id.to_s)
