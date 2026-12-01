import {
  pgTable,
  uuid,
  text,
  boolean,
  numeric,
  integer,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ── Admin ─────────────────────────────────────────────────────────────────────

export const adminUsers = pgTable("admin_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().$type<"super_admin" | "admin">(),
  fullName: text("full_name"),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const adminPermissions = pgTable("admin_permissions", {
  adminId: uuid("admin_id")
    .primaryKey()
    .references(() => adminUsers.id, { onDelete: "cascade" }),
  canCreate: boolean("can_create").notNull().default(false),
  canEdit: boolean("can_edit").notNull().default(false),
  canHide: boolean("can_hide").notNull().default(false),
});

// ── Products ──────────────────────────────────────────────────────────────────

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  sport: text("sport")
    .notNull()
    .$type<"football" | "rugby" | "basketball" | "formula_one" | "accessories">(),
  team: text("team"),
  description: text("description"),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  imageUrl: text("image_url"),
  backImageUrl: text("back_image_url"),
  sideImageUrl: text("side_image_url"),
  badgeUrl: text("badge_url"),
  isHidden: boolean("is_hidden").notNull().default(false),
  isFeatured: boolean("is_featured").notNull().default(false),
  isClearance: boolean("is_clearance").notNull().default(false),
  subCategory: text("sub_category"),
  createdBy: uuid("created_by").references(() => adminUsers.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productVariants = pgTable("product_variants", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  size: text("size").notNull(),
  stockQuantity: integer("stock_quantity").notNull().default(0),
  sku: text("sku"),
});

// ── Banners ───────────────────────────────────────────────────────────────────

export const banners = pgTable("banners", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  imageUrl: text("image_url"),
  videoUrl: text("video_url"),
  linkUrl: text("link_url"),
  position: text("position").notNull().default("hero"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Orders ────────────────────────────────────────────────────────────────────

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  customerName: text("customer_name"),
  customerPhone: text("customer_phone").notNull(),
  customerEmail: text("customer_email"),
  fulfillmentMethod: text("fulfillment_method")
    .notNull()
    .$type<"delivery" | "pickup">(),
  paymentMethod: text("payment_method")
    .notNull()
    .$type<"mpesa" | "till" | "pay_on_pickup" | "cash_on_delivery">(),
  paymentStatus: text("payment_status")
    .notNull()
    .default("pending")
    .$type<"pending" | "paid" | "failed" | "cancelled">(),
  orderStatus: text("order_status")
    .notNull()
    .default("processing")
    .$type<"processing" | "ready" | "out_for_delivery" | "completed" | "cancelled">(),
  totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull(),
  mpesaCheckoutRequestId: text("mpesa_checkout_request_id"),
  mpesaMerchantRequestId: text("mpesa_merchant_request_id"),
  deliveryAddress: jsonb("delivery_address"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: uuid("product_id").references(() => products.id),
  variantId: uuid("variant_id").references(() => productVariants.id),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
  customName: text("custom_name"),
  customNumber: text("custom_number"),
  customizationData: jsonb("customization_data"),
});

// ── Misc ──────────────────────────────────────────────────────────────────────

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  adminId: uuid("admin_id").references(() => adminUsers.id),
  action: text("action").notNull(),
  tableName: text("table_name").notNull(),
  recordId: uuid("record_id"),
  details: jsonb("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const teamLists = pgTable("team_lists", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  listType: text("list_type").notNull().$type<"epl" | "national" | "other">(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const stockReservations = pgTable("stock_reservations", {
  id: uuid("id").primaryKey().defaultRandom(),
  productVariantId: uuid("product_variant_id")
    .notNull()
    .references(() => productVariants.id),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id),
  quantity: integer("quantity").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  status: text("status")
    .notNull()
    .default("reserved")
    .$type<"reserved" | "confirmed" | "released">(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Relations (use snake_case names to match existing code expectations) ───────

export const productsRelations = relations(products, ({ many }) => ({
  product_variants: many(productVariants),
  order_items: many(orderItems),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  order_items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  products: one(products, { fields: [orderItems.productId], references: [products.id] }),
  product_variants: one(productVariants, {
    fields: [orderItems.variantId],
    references: [productVariants.id],
  }),
}));

export const adminUsersRelations = relations(adminUsers, ({ many }) => ({
  permissions: many(adminPermissions),
}));

export const adminPermissionsRelations = relations(adminPermissions, ({ one }) => ({
  admin: one(adminUsers, {
    fields: [adminPermissions.adminId],
    references: [adminUsers.id],
  }),
}));
