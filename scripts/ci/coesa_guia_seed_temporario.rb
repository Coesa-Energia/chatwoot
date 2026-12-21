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

DashboardApp.create!(
  account: account,
  user: pilot,
  title: 'Guia da conversa',
  inbox_ids: [inbox.id],
  content: [{ type: 'frame', url: 'http://127.0.0.1:5050/guia-sintetico.html' }]
)

File.write('tmp/coesa-guia-conversa-id', conversation.id.to_s)
