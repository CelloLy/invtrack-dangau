const express = require('express');
const router = express.Router();

const { verifyToken } = require('../middleware/auth');
const { allowRoles } = require('../middleware/rbac');

const authController = require('../controllers/authController');
const itemController = require('../controllers/itemController');
const warehouseController = require('../controllers/warehouseController');
const supplierController = require('../controllers/supplierController');
const inventoryController = require('../controllers/inventoryController');
const goodsReceiptController = require('../controllers/goodsReceiptController');
const goodsIssueController = require('../controllers/goodsIssueController');
const purchaseRequestController = require('../controllers/purchaseRequestController');
const purchaseOrderController = require('../controllers/purchaseOrderController');
const stockOpnameController = require('../controllers/stockOpnameController');
const dashboardController = require('../controllers/dashboardController');
const activityLogController = require('../controllers/activityLogController');

// 1. Auth Routes
router.post('/auth/login', authController.login);
router.get('/auth/me', verifyToken, authController.getMe);
router.get('/auth/users', verifyToken, authController.getUsers);

// 2. Master Data Barang (Items)
router.get('/items', verifyToken, itemController.getItems);
router.get('/items/:id', verifyToken, itemController.getItemById);
router.post('/items', verifyToken, allowRoles('Admin', 'Petugas Gudang'), itemController.createItem);
router.put('/items/:id', verifyToken, allowRoles('Admin', 'Petugas Gudang'), itemController.updateItem);
router.delete('/items/:id', verifyToken, allowRoles('Admin'), itemController.deleteItem);

router.get('/categories', verifyToken, itemController.getCategories);
router.get('/units', verifyToken, itemController.getUnits);

// 3. Warehouses
router.get('/warehouses', verifyToken, warehouseController.getWarehouses);
router.get('/warehouses/:id', verifyToken, warehouseController.getWarehouseById);

// 4. Suppliers
router.get('/suppliers', verifyToken, supplierController.getSuppliers);
router.post('/suppliers', verifyToken, allowRoles('Admin', 'Petugas Gudang'), supplierController.createSupplier);

// 5. Inventory & Movements
router.get('/inventory', verifyToken, inventoryController.getInventory);
router.get('/inventory/low-stock', verifyToken, inventoryController.getLowStock);
router.get('/inventory/movements', verifyToken, inventoryController.getMovements);

// 6. Goods Receipts (Barang Masuk / IN)
router.get('/goods-receipts', verifyToken, goodsReceiptController.getGoodsReceipts);
router.get('/goods-receipts/:id', verifyToken, goodsReceiptController.getGoodsReceiptById);
router.post('/goods-receipts', verifyToken, allowRoles('Admin', 'Petugas Gudang'), goodsReceiptController.createGoodsReceipt);

// 7. Goods Issues (Barang Keluar / Pengambilan OUT)
router.get('/goods-issues', verifyToken, goodsIssueController.getGoodsIssues);
router.get('/goods-issues/:id', verifyToken, goodsIssueController.getGoodsIssueById);
router.post('/goods-issues', verifyToken, allowRoles('Admin', 'Petugas Gudang'), goodsIssueController.createGoodsIssue);

// 8. Purchase Requests (PR)
router.get('/purchase-requests', verifyToken, purchaseRequestController.getPurchaseRequests);
router.post('/purchase-requests', verifyToken, allowRoles('Admin', 'Petugas Gudang'), purchaseRequestController.createPurchaseRequest);
router.put('/purchase-requests/:id/approve', verifyToken, allowRoles('Admin'), purchaseRequestController.approvePurchaseRequest);
router.put('/purchase-requests/:id/reject', verifyToken, allowRoles('Admin'), purchaseRequestController.rejectPurchaseRequest);

// 9. Purchase Orders (PO)
router.get('/purchase-orders', verifyToken, purchaseOrderController.getPurchaseOrders);
router.get('/purchase-orders/:id', verifyToken, purchaseOrderController.getPurchaseOrderById);
router.post('/purchase-orders', verifyToken, allowRoles('Admin'), purchaseOrderController.createPurchaseOrder);

// 10. Stock Opname
router.get('/stock-opnames', verifyToken, stockOpnameController.getStockOpnames);
router.get('/stock-opnames/:id', verifyToken, stockOpnameController.getStockOpnameById);
router.post('/stock-opnames', verifyToken, allowRoles('Admin', 'Petugas Gudang'), stockOpnameController.createStockOpname);

// 11. Dashboards
router.get('/dashboard/master', verifyToken, dashboardController.getMasterDashboard);
router.get('/dashboard/admin', verifyToken, dashboardController.getAdminDashboard);
router.get('/dashboard/warehouse', verifyToken, dashboardController.getWarehouseDashboard);

// 12. Activity Logs
router.get('/activity-logs', verifyToken, activityLogController.getActivityLogs);

module.exports = router;
