import {
  CONVERSATION_PERMISSIONS,
  CUSTOM_ROLE_PERMISSION_GROUPS,
  MANAGE_ALL_CONVERSATION_PERMISSIONS,
} from 'dashboard/constants/permissions';

export const hasPermissions = (
  requiredPermissions = [],
  availablePermissions = []
) => {
  return requiredPermissions.some(permission =>
    availablePermissions.includes(permission)
  );
};

export const getCurrentAccount = ({ accounts } = {}, accountId = null) => {
  return accounts.find(account => Number(account.id) === Number(accountId));
};

export const getUserPermissions = (user, accountId) => {
  const currentAccount = getCurrentAccount(user, accountId) || {};
  return currentAccount.permissions || [];
};

export const getUserRole = (user, accountId) => {
  const currentAccount = getCurrentAccount(user, accountId) || {};
  if (currentAccount.custom_role_id) {
    return 'custom_role';
  }

  return currentAccount.role || 'agent';
};

/**
 * Filters and transforms items based on user permissions.
 *
 * @param {Object} items - An object containing items to be filtered.
 * @param {Array} userPermissions - Array of permissions the user has.
 * @param {Function} getPermissions - Function to extract required permissions from an item.
 * @param {Function} [transformItem] - Optional function to transform each item after filtering.
 * @returns {Array} Filtered and transformed items.
 */
export const filterItemsByPermission = (
  items,
  userPermissions,
  getPermissions,
  transformItem = (key, item) => ({ key, ...item })
) => {
  // Helper function to check if an item has the required permissions
  const hasRequiredPermissions = item => {
    const requiredPermissions = getPermissions(item);
    return (
      requiredPermissions.length === 0 ||
      hasPermissions(requiredPermissions, userPermissions)
    );
  };

  return Object.entries(items)
    .filter(([, item]) => hasRequiredPermissions(item)) // Keep only items with required permissions
    .map(([key, item]) => transformItem(key, item)); // Transform each remaining item
};

/**
 * Splits a custom role's permissions into the display groups, leaving out empty groups
 * and the narrower conversation permissions already covered by "all conversations".
 *
 * @param {Array} permissions - Permissions of the custom role.
 * @returns {Array} Groups as { key, permissions }.
 */
export const groupRolePermissions = (permissions = []) => {
  const seesAll = permissions.includes(MANAGE_ALL_CONVERSATION_PERMISSIONS);
  const isCovered = permission =>
    seesAll &&
    permission !== MANAGE_ALL_CONVERSATION_PERMISSIONS &&
    CONVERSATION_PERMISSIONS.includes(permission);

  return CUSTOM_ROLE_PERMISSION_GROUPS.map(group => ({
    key: group.key,
    permissions: group.permissions.filter(
      permission => permissions.includes(permission) && !isCovered(permission)
    ),
  })).filter(group => group.permissions.length);
};
