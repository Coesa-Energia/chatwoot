# A lista das rotas da API da conta, tirada das rotas reais da aplicação, com a permissão de chave que cada
# uma exige. Nunca fica desatualizada: rota nova aparece sozinha, já com a permissão que a regra geral lhe dá.
class ApiKeys::Catalog
  def self.routes
    @routes ||= Rails.application.routes.routes.filter_map { |route| entry(route) }.uniq.sort_by { |entry| [entry[:path], entry[:method]] }
  end

  def self.entry(route)
    controller = route.defaults[:controller].to_s
    return unless controller.match?(ApiKeys::Permissions::ACCOUNT_API) && route.verb.present?

    action = route.defaults[:action].to_s
    required = ApiKeys::Permissions.required(controller: controller, action: action, read: route.verb == 'GET')
    return if required.nil?

    {
      method: route.verb,
      path: route.path.spec.to_s.delete_suffix('(.:format)'),
      action: "#{controller.sub(ApiKeys::Permissions::ACCOUNT_API, '').presence || 'accounts'}##{action}",
      permissions: required
    }
  end
end
