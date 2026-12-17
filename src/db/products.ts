import { db } from './index.ts';
import {
  products,
  productVariants,
  merchants,
  orders,
  orderItems,
  warranties,
  stockLogs,
  auditLogs,
  telegramAlerts,
  flashDeals,
} from './schema.ts';
import { eq, desc, and } from 'drizzle-orm';
import { Product, Merchant, Order, StockMovementLog, AuditLog, TelegramAlert, FlashDealNomination } from '../types.ts';

export class InsufficientStockError extends Error {
  public readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'InsufficientStockError';
  }
}

export class PostgresService {
  // 1. PRODUCTS
  public static async getAllProducts(): Promise<Product[]> {
    try {
      const rows = await db.select().from(products);
      return rows.map((r) => ({
        id: r.id,
        nameEn: r.nameEn,
        nameAm: r.nameAm,
        category: r.category,
        price: r.priceEtb,
        brand: r.brand,
        status: r.status as any,
        lowStockThreshold: r.reorderThreshold,
        merchantId: r.merchantId,
        merchantName: r.merchantName,
        descriptionEn: r.descriptionEn,
        descriptionAm: r.descriptionAm,
        image: r.image,
        variants: (r.variants as any[]) || [],
        specifications: (r.specifications as any) || {},
        rating: r.rating,
        reviewsCount: r.reviewsCount,
        condition: (r.condition as any) || 'SEALED',
        conditionTextEn: r.conditionTextEn || 'Factory Sealed',
        conditionTextAm: r.conditionTextAm || 'በፋብሪካው የታሸገ',
        warrantyMonths: r.warrantyMonths || 12,
        warrantyTextEn: r.warrantyTextEn || '12 Months Official Warranty',
        warrantyTextAm: r.warrantyTextAm || 'የ12 ወራት ኦፊሴላዊ ዋስትና',
        reviews: (r.reviews as any[]) || [],
        featured: true,
      }));
    } catch (error) {
      console.error('Error fetching products from PostgreSQL:', error);
      return [];
    }
  }

  public static async saveProduct(p: Product): Promise<void> {
    try {
      await db
        .insert(products)
        .values({
          id: p.id,
          nameEn: p.nameEn,
          nameAm: p.nameAm,
          category: p.category,
          priceEtb: p.price,
          brand: p.brand || 'Generic',
          status: p.status || 'APPROVED',
          inStock: p.variants ? p.variants.some((v) => v.onHand > 0) : true,
          merchantId: p.merchantId || 'MERCH-001',
          merchantName: p.merchantName || 'Kasma Express Tech',
          descriptionEn: p.descriptionEn || '',
          descriptionAm: p.descriptionAm || '',
          image: p.image || '',
          sku: p.variants && p.variants[0] ? p.variants[0].sku : `SKU-${p.id}`,
          reorderThreshold: p.lowStockThreshold || 5,
          condition: (p.condition as any) || 'SEALED',
          conditionTextEn: p.conditionTextEn || 'Factory Sealed',
          conditionTextAm: p.conditionTextAm || 'በፋብሪካው የታሸገ',
          warrantyMonths: p.warrantyMonths || 12,
          warrantyTextEn: p.warrantyTextEn || `${p.warrantyMonths || 12} Months Official Warranty`,
          warrantyTextAm: p.warrantyTextAm || `የ${p.warrantyMonths || 12} ወራት ኦፊሴላዊ ዋስትና`,
          variants: p.variants || [],
          specifications: (p as any).specifications || {},
          reviews: p.reviews || [],
        })
        .onConflictDoUpdate({
          target: products.id,
          set: {
            nameEn: p.nameEn,
            nameAm: p.nameAm,
            category: p.category,
            priceEtb: p.price,
            brand: p.brand || 'Generic',
            status: p.status || 'APPROVED',
            merchantId: p.merchantId || 'MERCH-001',
            merchantName: p.merchantName || 'Kasma Express Tech',
            descriptionEn: p.descriptionEn || '',
            descriptionAm: p.descriptionAm || '',
            image: p.image || '',
            variants: p.variants || [],
            specifications: (p as any).specifications || {},
            reviews: p.reviews || [],
            condition: (p.condition as any) || 'SEALED',
            warrantyMonths: p.warrantyMonths || 12,
          },
        });

      // Dual-sync normalized product_variants rows
      if (Array.isArray(p.variants)) {
        for (const v of p.variants) {
          if (!v?.sku) continue;
          const variantId = `${p.id}::${v.sku}`;
          await db
            .insert(productVariants)
            .values({
              id: variantId,
              productId: p.id,
              sku: v.sku,
              name: v.name || 'Standard',
              color: (v as any).color || null,
              storage: (v as any).storage || null,
              priceEtb: Number((v as any).price ?? p.price),
              onHand: Number(v.onHand ?? 0),
              reserved: 0,
            })
            .onConflictDoUpdate({
              target: productVariants.id,
              set: {
                name: v.name || 'Standard',
                color: (v as any).color || null,
                storage: (v as any).storage || null,
                priceEtb: Number((v as any).price ?? p.price),
                onHand: Number(v.onHand ?? 0),
                updatedAt: new Date(),
              },
            });
        }
      }
    } catch (error) {
      console.error('Error saving product to PostgreSQL:', error);
    }
  }

  public static async deleteProduct(id: string): Promise<void> {
    try {
      await db.delete(products).where(eq(products.id, id));
    } catch (error) {
      console.error('Error deleting product from PostgreSQL:', error);
    }
  }

  // 2. MERCHANTS
  public static async getAllMerchants(): Promise<Merchant[]> {
    try {
      const rows = await db.select().from(merchants);
      return rows.map((r) => ({
        id: r.id,
        storeName: r.storeName,
        ownerName: r.ownerName,
        email: r.email,
        phone: r.phone,
        status: r.status as any,
        kycStatus: r.kycStatus as any,
        kycDocument: r.kycDocument || undefined,
        telegramUsername: r.telegramUsername || undefined,
        telegramChatId: r.telegramChatId || undefined,
        telegramNotificationsEnabled: r.telegramNotificationsEnabled ?? true,
        balance: r.balance,
        payouts: (r.payouts as any[]) || [],
        savedBankAccounts: (r.savedBankAccounts as any[]) || [],
      }));
    } catch (error) {
      console.error('Error fetching merchants from PostgreSQL:', error);
      return [];
    }
  }

  public static async saveMerchant(m: Merchant): Promise<void> {
    try {
      await db
        .insert(merchants)
        .values({
          id: m.id,
          storeName: m.storeName,
          ownerName: m.ownerName,
          email: m.email,
          phone: m.phone,
          status: m.status || 'APPROVED',
          tier: (m as any).tier || 'Verified Merchant',
          rating: (m as any).rating || 5.0,
          commissionRate: 0.08,
          balance: m.balance || 0,
          kycStatus: m.kycStatus || 'APPROVED',
          kycDocument: m.kycDocument || null,
          telegramUsername: m.telegramUsername || null,
          telegramChatId: m.telegramChatId || null,
          telegramNotificationsEnabled: m.telegramNotificationsEnabled ?? true,
          payouts: m.payouts || [],
          savedBankAccounts: m.savedBankAccounts || [],
        })
        .onConflictDoUpdate({
          target: merchants.id,
          set: {
            storeName: m.storeName,
            ownerName: m.ownerName,
            email: m.email,
            phone: m.phone,
            status: m.status || 'APPROVED',
            balance: m.balance || 0,
            kycStatus: m.kycStatus || 'APPROVED',
            kycDocument: m.kycDocument || null,
            telegramUsername: m.telegramUsername || null,
            telegramChatId: m.telegramChatId || null,
            telegramNotificationsEnabled: m.telegramNotificationsEnabled ?? true,
            payouts: m.payouts || [],
            savedBankAccounts: m.savedBankAccounts || [],
          },
        });
    } catch (error) {
      console.error('Error saving merchant to PostgreSQL:', error);
    }
  }

  // 3. ORDERS
  public static async getAllOrders(): Promise<Order[]> {
    try {
      const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
      return rows.map((r) => ({
        id: r.id,
        customerId: r.customerId || 'cust-1',
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        shippingAddress: r.shippingAddress,
        subCity: r.subCity || undefined,
        landmark: r.landmark || undefined,
        items: (r.items as any[]) || [],
        subtotal: r.subtotal,
        shippingFee: r.shippingFee,
        total: r.totalAmountEtb,
        paymentMethod: r.paymentMethod as any,
        paymentId: r.txRef,
        status: r.orderStatus as any,
        channel: (r.channel as any) || 'WEB',
        discountCode: r.discountCode || undefined,
        discountAmount: r.discountAmount || 0,
        paymentReceipt: r.paymentReceipt || undefined,
        paymentReference: r.paymentReference || undefined,
        bankName: (r.bankName as any) || undefined,
        merchantTelegramConfirmed: r.merchantTelegramConfirmed ?? undefined,
        handoverPin: r.handoverPin || undefined,
        deliveryPersonnel: (r.deliveryPersonnel as any) || undefined,
        fulfillment: (r.fulfillment as any) || undefined,
        deliveryDelay: (r.deliveryDelay as any) || undefined,
        courierId: r.courierId || undefined,
        courierName: r.courierName || undefined,
        courierPhone: r.courierPhone || undefined,
        verifiedAt: r.verifiedAt || undefined,
        createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
      }));
    } catch (error) {
      console.error('Error fetching orders from PostgreSQL:', error);
      return [];
    }
  }

  private static async syncNormalizedOrderRows(executor: any, o: Order): Promise<void> {
    if (Array.isArray(o.items)) {
      for (let i = 0; i < o.items.length; i++) {
        const item = o.items[i];
        if (!item?.product?.id || !item?.sku) continue;
        const itemId = `${o.id}::${item.sku}::${i}`;
        const qty = Number(item.quantity || 1);
        const unitPrice = Number(item.price || 0);
        await executor
          .insert(orderItems)
          .values({
            id: itemId,
            orderId: o.id,
            productId: item.product.id,
            merchantId: item.product.merchantId || 'MERCH-001',
            sku: item.sku,
            productName: item.product.nameEn || 'Item',
            quantity: qty,
            unitPriceEtb: unitPrice,
            lineTotalEtb: unitPrice * qty,
          })
          .onConflictDoNothing();
      }
    }

    if (Array.isArray((o as any).warranties)) {
      for (const w of (o as any).warranties) {
        if (!w?.serialNumber) continue;
        await executor
          .insert(warranties)
          .values({
            id: w.id || w.serialNumber,
            serialNumber: w.serialNumber,
            orderId: o.id,
            productId: w.productId || o.items?.[0]?.product?.id || 'unknown',
            sku: w.sku || o.items?.[0]?.sku || 'SKU',
            customerName: o.customerName || 'Customer',
            customerPhone: o.customerPhone || '',
            warrantyMonths: Number(w.warrantyMonths || 12),
            status: w.status || 'ACTIVE',
            expiresAt: w.expiresAt ? new Date(w.expiresAt) : null,
          })
          .onConflictDoNothing();
      }
    }
  }

  public static async saveOrder(o: Order): Promise<void> {
    try {
      await db
        .insert(orders)
        .values({
          id: o.id,
          customerId: o.customerId || `cust-${Date.now()}`,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          customerCity: 'Addis Ababa',
          subCity: o.subCity || null,
          landmark: o.landmark || null,
          shippingAddress: o.shippingAddress,
          items: o.items || [],
          subtotal: o.subtotal || o.total,
          shippingFee: o.shippingFee || 0,
          totalAmountEtb: o.total,
          paymentMethod: o.paymentMethod,
          paymentStatus: o.status === 'PAID' || o.status === 'DELIVERED' ? 'COMPLETED' : 'PENDING',
          orderStatus: o.status || 'PROCESSING',
          txRef: o.paymentId || `TX-${o.id}`,
          channel: o.channel || 'WEB',
          discountCode: o.discountCode || null,
          discountAmount: o.discountAmount || 0,
          paymentReceipt: o.paymentReceipt || null,
          paymentReference: o.paymentReference || null,
          bankName: o.bankName || null,
          merchantTelegramConfirmed: o.merchantTelegramConfirmed ?? null,
          handoverPin: o.handoverPin || null,
          deliveryPersonnel: o.deliveryPersonnel || null,
          fulfillment: (o as any).fulfillment || null,
          deliveryDelay: (o as any).deliveryDelay || null,
          courierId: (o as any).courierId || null,
          courierName: o.courierName || null,
          courierPhone: o.courierPhone || null,
          verifiedAt: (o as any).verifiedAt || null,
        })
        .onConflictDoUpdate({
          target: orders.id,
          set: {
            orderStatus: o.status || 'PROCESSING',
            paymentStatus: o.status === 'PAID' || o.status === 'DELIVERED' ? 'COMPLETED' : 'PENDING',
            paymentReceipt: o.paymentReceipt || null,
            paymentReference: o.paymentReference || null,
            bankName: o.bankName || null,
            merchantTelegramConfirmed: o.merchantTelegramConfirmed ?? null,
            handoverPin: o.handoverPin || null,
            deliveryPersonnel: o.deliveryPersonnel || null,
            fulfillment: (o as any).fulfillment || null,
            deliveryDelay: (o as any).deliveryDelay || null,
            courierId: (o as any).courierId || null,
            courierName: o.courierName || null,
            courierPhone: o.courierPhone || null,
            verifiedAt: (o as any).verifiedAt || null,
          },
        });

      await PostgresService.syncNormalizedOrderRows(db, o);
    } catch (error) {
      console.error('Error saving order to PostgreSQL:', error);
    }
  }

  // 4. STOCK LOGS
  public static async getAllStockLogs(): Promise<StockMovementLog[]> {
    try {
      const rows = await db.select().from(stockLogs).orderBy(desc(stockLogs.timestamp));
      return rows.map((r) => ({
        id: r.id,
        sku: r.sku,
        productName: r.productId,
        previousQty: r.previousQty,
        newQty: r.newQty,
        difference: r.change,
        reason: r.reason,
        actor: r.actor,
        timestamp: r.timestamp,
      }));
    } catch (error) {
      console.error('Error fetching stock logs from PostgreSQL:', error);
      return [];
    }
  }

  public static async saveStockLog(log: StockMovementLog, productId: string): Promise<void> {
    try {
      await db
        .insert(stockLogs)
        .values({
          id: log.id,
          productId,
          sku: log.sku,
          change: log.difference,
          previousQty: log.previousQty,
          newQty: log.newQty,
          reason: log.reason,
          actor: log.actor,
          timestamp: log.timestamp,
        })
        .onConflictDoNothing();
    } catch (error) {
      console.error('Error saving stock log to PostgreSQL:', error);
    }
  }

  // 5. AUDIT LOGS
  public static async getAllAuditLogs(): Promise<AuditLog[]> {
    try {
      const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.timestamp));
      return rows.map((r) => ({
        id: r.id,
        actor: r.actor,
        action: r.action,
        details: r.details,
        severity: r.severity as any,
        timestamp: r.timestamp,
      }));
    } catch (error) {
      console.error('Error fetching audit logs from PostgreSQL:', error);
      return [];
    }
  }

  public static async logAudit(actor: string, action: string, details: string, severity: string): Promise<void> {
    try {
      const id = `al-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await db.insert(auditLogs).values({
        id,
        actor,
        action,
        details,
        severity,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error writing audit log to PostgreSQL:', error);
    }
  }

  // 6. TELEGRAM ALERTS
  public static async getAllAlerts(): Promise<TelegramAlert[]> {
    try {
      const rows = await db.select().from(telegramAlerts).orderBy(desc(telegramAlerts.timestamp));
      return rows.map((r) => ({
        id: r.id,
        type: r.type as any,
        message: r.message,
        timestamp: r.timestamp,
        read: r.read,
        orderId: r.orderId || undefined,
        chatId: r.chatId || undefined,
      }));
    } catch (error) {
      console.error('Error fetching alerts from PostgreSQL:', error);
      return [];
    }
  }

  public static async saveAlert(alert: TelegramAlert): Promise<void> {
    try {
      await db
        .insert(telegramAlerts)
        .values({
          id: alert.id,
          type: alert.type,
          message: alert.message,
          timestamp: alert.timestamp,
          read: alert.read,
          orderId: alert.orderId || null,
          chatId: alert.chatId || null,
        })
        .onConflictDoNothing();
    } catch (error) {
      console.error('Error saving alert to PostgreSQL:', error);
    }
  }

  public static async markAlertRead(id: string): Promise<void> {
    try {
      await db.update(telegramAlerts).set({ read: true }).where(eq(telegramAlerts.id, id));
    } catch (error) {
      console.error('Error marking alert read in PostgreSQL:', error);
    }
  }

  // 7. FLASH DEALS
  public static async getAllFlashDeals(): Promise<FlashDealNomination[]> {
    try {
      const rows = await db.select().from(flashDeals);
      return rows.map((r) => ({
        id: r.id,
        productId: r.productId,
        merchantId: r.merchantId,
        merchantName: r.merchantName,
        productNameEn: r.productNameEn,
        productNameAm: r.productNameAm,
        productImage: r.productImage,
        category: r.category,
        originalPrice: r.originalPrice,
        discountPct: r.discountPct,
        flashPrice: r.flashPrice,
        dealStock: r.dealStock,
        claimedStock: r.claimedStock,
        durationHours: r.durationHours,
        startDate: r.startDate,
        endDate: r.endDate,
        status: r.status as any,
        bannerTag: r.bannerTag || undefined,
        campaignTitle: r.campaignTitle || undefined,
        notes: r.notes || undefined,
        createdAt: r.createdAt,
      }));
    } catch (error) {
      console.error('Error fetching flash deals from PostgreSQL:', error);
      return [];
    }
  }

  public static async saveFlashDeal(deal: FlashDealNomination): Promise<void> {
    try {
      await db
        .insert(flashDeals)
        .values({
          id: deal.id,
          productId: deal.productId,
          merchantId: deal.merchantId,
          merchantName: deal.merchantName,
          productNameEn: deal.productNameEn,
          productNameAm: deal.productNameAm,
          productImage: deal.productImage,
          category: deal.category,
          originalPrice: deal.originalPrice,
          discountPct: deal.discountPct,
          flashPrice: deal.flashPrice,
          dealStock: deal.dealStock,
          claimedStock: deal.claimedStock || 0,
          durationHours: deal.durationHours || 48,
          startDate: deal.startDate,
          endDate: deal.endDate,
          status: deal.status || 'ACTIVE',
          bannerTag: deal.bannerTag || null,
          campaignTitle: deal.campaignTitle || null,
          notes: deal.notes || null,
          createdAt: deal.createdAt,
        })
        .onConflictDoUpdate({
          target: flashDeals.id,
          set: {
            discountPct: deal.discountPct,
            flashPrice: deal.flashPrice,
            dealStock: deal.dealStock,
            claimedStock: deal.claimedStock || 0,
            status: deal.status || 'ACTIVE',
            endDate: deal.endDate,
            bannerTag: deal.bannerTag || null,
            campaignTitle: deal.campaignTitle || null,
            notes: deal.notes || null,
          },
        });
    } catch (error) {
      console.error('Error saving flash deal to PostgreSQL:', error);
    }
  }

  /**
   * Atomic PostgreSQL checkout transaction:
   * Locks product, active flash deal, and merchant rows with FOR UPDATE so concurrent
   * flash-deal checkouts cannot oversell stock or corrupt balances.
   */
  public static async executeTransactionalCheckout(order: Order): Promise<{
    updatedVariantsByProduct: Record<string, any[]>;
    updatedDealClaimed: Record<string, number>;
    merchantBalances: Record<string, number>;
    createdStockLogs: Array<{ log: StockMovementLog; productId: string }>;
  }> {
    return db.transaction(async (tx) => {
      const updatedVariantsByProduct: Record<string, any[]> = {};
      const updatedDealClaimed: Record<string, number> = {};
      const merchantBalances: Record<string, number> = {};
      const createdStockLogs: Array<{ log: StockMovementLog; productId: string }> = [];

      // 1. Lock each product row and atomically verify & deduct variant stock
      for (const item of order.items) {
        const qty = Number(item.quantity) || 0;
        if (qty <= 0) {
          throw new InsufficientStockError(`Invalid quantity for SKU ${item.sku}.`);
        }

        const [prodRow] = await tx
          .select()
          .from(products)
          .where(eq(products.id, item.product.id))
          .for('update');

        if (!prodRow) {
          throw new InsufficientStockError(`Product "${item.product.nameEn}" is no longer available.`);
        }

        const currentVariants = Array.isArray(prodRow.variants) ? [...prodRow.variants] : [];
        const variantIdx = currentVariants.findIndex((v: any) => v.sku === item.sku);
        if (variantIdx === -1) {
          throw new InsufficientStockError(`Variant ${item.sku} for "${prodRow.nameEn}" was not found.`);
        }

        const previousQty = Number(currentVariants[variantIdx].onHand || 0);
        if (previousQty < qty) {
          throw new InsufficientStockError(
            `Insufficient stock for "${prodRow.nameEn}" (${item.sku}): ${previousQty} remaining, ${qty} requested.`
          );
        }

        const newQty = previousQty - qty;
        currentVariants[variantIdx] = {
          ...currentVariants[variantIdx],
          onHand: newQty,
        };
        updatedVariantsByProduct[prodRow.id] = currentVariants;

        await tx
          .update(products)
          .set({
            variants: currentVariants,
            inStock: currentVariants.some((v: any) => (v.onHand || 0) > 0),
          })
          .where(eq(products.id, prodRow.id));

        const stockLog: StockMovementLog = {
          id: `stk-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          sku: item.sku,
          productName: prodRow.nameEn,
          previousQty,
          newQty,
          difference: -qty,
          reason: `Order Checkout #${order.id}`,
          actor: 'PostgreSQL Tx Engine',
          timestamp: new Date().toISOString(),
        };
        createdStockLogs.push({ log: stockLog, productId: prodRow.id });

        await tx.insert(stockLogs).values({
          id: stockLog.id,
          productId: prodRow.id,
          sku: stockLog.sku,
          change: stockLog.difference,
          previousQty: stockLog.previousQty,
          newQty: stockLog.newQty,
          reason: stockLog.reason,
          actor: stockLog.actor,
          timestamp: stockLog.timestamp,
        });

        // 2. If product has an active flash deal, enforce & increment claimedStock atomically
        const activeDeals = await tx
          .select()
          .from(flashDeals)
          .where(and(eq(flashDeals.productId, prodRow.id), eq(flashDeals.status, 'ACTIVE')))
          .for('update');

        const nowMs = Date.now();
        for (const deal of activeDeals) {
          if (deal.endDate && new Date(deal.endDate).getTime() <= nowMs) continue;
          const nextClaimed = (deal.claimedStock || 0) + qty;
          if (nextClaimed > deal.dealStock) {
            throw new InsufficientStockError(
              `Flash deal stock exhausted for "${prodRow.nameEn}" (${Math.max(0, deal.dealStock - (deal.claimedStock || 0))} deal units left).`
            );
          }
          await tx
            .update(flashDeals)
            .set({ claimedStock: nextClaimed })
            .where(eq(flashDeals.id, deal.id));
          updatedDealClaimed[deal.id] = nextClaimed;
        }
      }

      // 3. Persist Order inside the same atomic transaction
      await tx.insert(orders).values({
        id: order.id,
        customerId: order.customerId || `cust-${Date.now()}`,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerCity: 'Addis Ababa',
        subCity: order.subCity || null,
        landmark: order.landmark || null,
        shippingAddress: order.shippingAddress,
        items: order.items || [],
        subtotal: order.subtotal || order.total,
        shippingFee: order.shippingFee || 0,
        totalAmountEtb: order.total,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.status === 'PAID' || order.status === 'DELIVERED' ? 'COMPLETED' : 'PENDING',
        orderStatus: order.status || 'PROCESSING',
        txRef: order.paymentId || `TX-${order.id}`,
        channel: order.channel || 'WEB',
        discountCode: order.discountCode || null,
        discountAmount: order.discountAmount || 0,
        paymentReceipt: order.paymentReceipt || null,
        paymentReference: order.paymentReference || null,
        bankName: order.bankName || null,
        merchantTelegramConfirmed: order.merchantTelegramConfirmed ?? null,
        handoverPin: order.handoverPin || null,
        deliveryPersonnel: order.deliveryPersonnel || null,
        fulfillment: (order as any).fulfillment || null,
        deliveryDelay: (order as any).deliveryDelay || null,
        courierId: (order as any).courierId || null,
        courierName: order.courierName || null,
        courierPhone: order.courierPhone || null,
        verifiedAt: (order as any).verifiedAt || null,
      });

      await PostgresService.syncNormalizedOrderRows(tx, order);

      // 4. Lock and credit each merchant balance atomically
      const uniqueMerchIds = Array.from(new Set(order.items.map((item) => item.product.merchantId || 'm1')));
      for (const mId of uniqueMerchIds) {
        const merchantItems = order.items.filter((item) => (item.product.merchantId || 'm1') === mId);
        if (merchantItems.length === 0) continue;
        const merchantTotal = merchantItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const netSettlement = Math.round(merchantTotal * 0.97);

        const [merchRow] = await tx
          .select()
          .from(merchants)
          .where(eq(merchants.id, mId))
          .for('update');

        if (merchRow) {
          const nextBalance = (merchRow.balance || 0) + netSettlement;
          await tx
            .update(merchants)
            .set({ balance: nextBalance })
            .where(eq(merchants.id, mId));
          merchantBalances[mId] = nextBalance;
        }
      }

      return {
        updatedVariantsByProduct,
        updatedDealClaimed,
        merchantBalances,
        createdStockLogs,
      };
    });
  }
}

// Backwards-compatible alias for existing imports
export const CloudSqlProductService = PostgresService;
