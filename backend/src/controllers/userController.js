const userModel = require('../models/userModel');
const { AppError } = require('../utils/errors');

async function list(req, res, next) {
  try {
    const users = await userModel.listUsers();
    res.json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
}

async function assignRole(req, res, next) {
  try {
    const { role, storeId } = req.body;
    if (role === 'store_manager' && !storeId) {
      throw new AppError('storeId is required when assigning the store_manager role', 400, 'STORE_ID_REQUIRED');
    }
    const updated = await userModel.updateUserRole(req.params.id, {
      role,
      storeId: role === 'store_manager' ? storeId : null,
    });
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, assignRole };
