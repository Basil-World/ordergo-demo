import { internalMutation, action } from "../../_generated/server";
import { v } from "convex/values";
import { Id } from "../../_generated/dataModel";
import { internal } from "../../_generated/api";

export const seedInternal = internalMutation({
  args: {},
  returns: v.object({
    restaurantsCreated: v.number(),
    staffCreated: v.number(),
    categoriesCreated: v.number(),
    itemsCreated: v.number(),
    tablesCreated: v.number(),
  }),
  handler: async (ctx) => {
    const restaurantsData = [
      {
        name: "Koco",
        address: "Kottayam, Kerala, India",
        phone: "+91-80-23456789",
        currency: "INR",
        adminEmail: "admin@koco.com",
        adminName: "Koco Admin",
        staff: [  
          { email: "noelgeorgi24bcd23@iiitkottayam.ac.in", name: "Noel -staff", role: "staff" as const },
          { email: "lorem.ipsum.dummy.dev@gmail.com", name: "lorem -admin", role: "admin" as const },
        ],
        categories: [
          {
            name: "Starters",
            order: 1,
            items: [
              { name: "Paneer Tikka", description: "Grilled cottage cheese cubes marinated in spices", price: 320, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&h=600&fit=crop" },
              { name: "Chicken 65", description: "Spicy deep-fried chicken chunks", price: 380, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Main Course",
            order: 2,
            items: [
              { name: "Butter Chicken", description: "Creamy tomato-based curry with tender chicken", price: 450, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?w=800&h=600&fit=crop" },
              { name: "Dal Makhani", description: "Creamy black lentils cooked overnight", price: 280, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&h=600&fit=crop" },
              { name: "Biryani", description: "Fragrant basmati rice with spiced meat", price: 380, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Desserts",
            order: 3,
            items: [
              { name: "Gulab Jamun", description: "Sweet milk dumplings in sugar syrup", price: 120, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&h=600&fit=crop" },
              { name: "Kulfi", description: "Traditional Indian ice cream", price: 100, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Beverages",
            order: 4,
            items: [
              { name: "Mango Lassi", description: "Sweet yogurt drink with mango", price: 80, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=800&h=600&fit=crop" },
              { name: "Masala Chai", description: "Spiced Indian tea", price: 40, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=800&h=600&fit=crop" },
            ],
          },
        ],
        tables: Array.from({ length: 12 }, (_, i) => ({
          number: i + 1,
          label: `Table ${i + 1}`,
          status: "active" as const,
        })),
      },
      {
        name: "KFC",
        address: "Kozhikode, Kerala, India",
        phone: "+91-22-23456789",
        currency: "INR",
        adminEmail: "admin@kfc.com",
        adminName: "KFC Admin",
        staff: [
          { email: "chef@kfc.com", name: "Chef Giuseppe", role: "staff" as const },
          { email: "waiter1@kfc.com", name: "Alessandro", role: "staff" as const },
        ],
        categories: [
          {
            name: "Appetizers",
            order: 1,
            items: [
              { name: "Bruschetta", description: "Toasted bread with tomatoes and basil", price: 280, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1572441713132-51c75654db73?w=800&h=600&fit=crop" },
              { name: "Caprese Salad", description: "Fresh mozzarella, tomatoes, and basil", price: 320, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Pasta",
            order: 2,
            items: [
              { name: "Spaghetti Carbonara", description: "Creamy pasta with bacon and eggs", price: 450, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=800&h=600&fit=crop" },
              { name: "Penne Arrabbiata", description: "Spicy tomato pasta", price: 380, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1551892374-ecf8754cf8b0?w=800&h=600&fit=crop" },
              { name: "Lasagna", description: "Layered pasta with meat and cheese", price: 480, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1574894709920-11b28e7367e3?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Pizza",
            order: 3,
            items: [
              { name: "Margherita", description: "Classic tomato, mozzarella, and basil", price: 350, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=800&h=600&fit=crop" },
              { name: "Pepperoni", description: "Spicy pepperoni with cheese", price: 450, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1628840042765-356cda07504e?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Desserts",
            order: 4,
            items: [
              { name: "Tiramisu", description: "Coffee-flavored Italian dessert", price: 280, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=800&h=600&fit=crop" },
              { name: "Gelato", description: "Italian ice cream", price: 180, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800&h=600&fit=crop" },
            ],
          },
        ],
        tables: Array.from({ length: 8 }, (_, i) => ({
          number: i + 1,
          label: `Table ${i + 1}`,
          status: "active" as const,
        })),
      },
      {
        name: "Domino's",
        address: "Thiruvananthapuram, Kerala, India",
        phone: "+91-11-23456789",
        currency: "INR",
        adminEmail: "admin@dominos.com",
        adminName: "Domino's Admin",
        staff: [
          { email: "chef@dominos.com", name: "Chef Zhang", role: "staff" as const },
          { email: "manager@dominos.com", name: "Manager Chen", role: "admin" as const },
        ],
        categories: [
          {
            name: "Soups",
            order: 1,
            items: [
              { name: "Hot & Sour Soup", description: "Spicy and tangy soup", price: 180, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=800&h=600&fit=crop" },
              { name: "Chicken Manchow Soup", description: "Spicy chicken soup", price: 200, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Starters",
            order: 2,
            items: [
              { name: "Spring Rolls", description: "Crispy vegetable rolls", price: 220, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=800&h=600&fit=crop" },
              { name: "Chicken Dimsum", description: "Steamed chicken dumplings", price: 280, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Main Course",
            order: 3,
            items: [
              { name: "Kung Pao Chicken", description: "Spicy stir-fried chicken", price: 450, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=800&h=600&fit=crop" },
              { name: "Mapo Tofu", description: "Spicy Sichuan tofu dish", price: 380, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&h=600&fit=crop" },
              { name: "Vegetable Fried Rice", description: "Stir-fried rice with vegetables", price: 280, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Desserts",
            order: 4,
            items: [
              { name: "Mango Pudding", description: "Creamy mango dessert", price: 180, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800&h=600&fit=crop" },
            ],
          },
        ],
        tables: Array.from({ length: 10 }, (_, i) => ({
          number: i + 1,
          label: `Table ${i + 1}`,
          status: "active" as const,
        })),
      },
      {
        name: "McDonald's",
        address: "Kochi, Kerala, India",
        phone: "+91-80-98765432",
        currency: "INR",
        adminEmail: "admin@mcdonalds.com",
        adminName: "McDonald's Admin",
        staff: [
          { email: "chef@mcdonalds.com", name: "Chef Mike", role: "staff" as const },
          { email: "cashier@mcdonalds.com", name: "Sarah", role: "staff" as const },
        ],
        categories: [
          {
            name: "Burgers",
            order: 1,
            items: [
              { name: "Classic Burger", description: "Beef patty with lettuce, tomato, and special sauce", price: 250, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&h=600&fit=crop" },
              { name: "Veg Burger", description: "Vegetable patty with fresh veggies", price: 180, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1525059696034-4967a7290027?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Sides",
            order: 2,
            items: [
              { name: "French Fries", description: "Crispy golden fries", price: 120, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=800&h=600&fit=crop" },
              { name: "Chicken Wings", description: "Spicy buffalo wings", price: 280, type: "non-veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=800&h=600&fit=crop" },
            ],
          },
          {
            name: "Beverages",
            order: 3,
            items: [
              { name: "Cola", description: "Chilled soft drink", price: 60, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=800&h=600&fit=crop" },
              { name: "Milkshake", description: "Chocolate milkshake", price: 150, type: "veg" as const, isAvailable: true, imageUrl: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=800&h=600&fit=crop" },
            ],
          },
        ],
        tables: Array.from({ length: 6 }, (_, i) => ({
          number: i + 1,
          label: `Table ${i + 1}`,
          status: "active" as const,
        })),
      },
    ];

    let restaurantsCreated = 0;
    let staffCreated = 0;
    let categoriesCreated = 0;
    let itemsCreated = 0;
    let tablesCreated = 0;

    for (const restaurantData of restaurantsData) {
      const restaurantId = await ctx.db.insert("restaurants", {
        name: restaurantData.name,
        address: restaurantData.address,
        phone: restaurantData.phone,
        currency: restaurantData.currency,
      });
      restaurantsCreated++;

      await ctx.db.insert("staff", {
        email: restaurantData.adminEmail,
        name: restaurantData.adminName,
        restaurantId,
        role: "admin",
      });
      staffCreated++;

      for (const staffMember of restaurantData.staff) {
        await ctx.db.insert("staff", {
          email: staffMember.email,
          name: staffMember.name,
          restaurantId,
          role: staffMember.role,
        });
        staffCreated++;
      }

      const categoryIds: Record<string, Id<"menuCategories">> = {};
      for (const categoryData of restaurantData.categories) {
        const categoryId = await ctx.db.insert("menuCategories", {
          name: categoryData.name,
          restaurantId,
          order: categoryData.order,
        });
        categoriesCreated++;
        categoryIds[categoryData.name] = categoryId;

        for (const itemData of categoryData.items) {
          await ctx.db.insert("menuItems", {
            name: itemData.name,
            description: itemData.description,
            price: itemData.price,
            categoryId,
            restaurantId,
            type: itemData.type,
            isAvailable: itemData.isAvailable,
            imageUrl: itemData.imageUrl,
          });
          itemsCreated++;
        }
      }

      const tableIds: Id<"tables">[] = [];
      for (const tableData of restaurantData.tables) {
        const tableId = await ctx.db.insert("tables", {
          number: tableData.number,
          label: tableData.label,
          restaurantId,
          status: tableData.status,
        });
        tablesCreated++;
        tableIds.push(tableId);
      }
    }

    return {
      restaurantsCreated,
      staffCreated,
      categoriesCreated,
      itemsCreated,
      tablesCreated,
    };
  },
});

export const seed = action({
  args: {},
  returns: v.object({
    restaurantsCreated: v.number(),
    staffCreated: v.number(),
    categoriesCreated: v.number(),
    itemsCreated: v.number(),
    tablesCreated: v.number(),
  }),
  handler: async (ctx): Promise<{
    restaurantsCreated: number;
    staffCreated: number;
    categoriesCreated: number;
    itemsCreated: number;
    tablesCreated: number;
  }> => {
    return await ctx.runMutation(internal.functions.manage.seed.seedInternal, {});
  },
});

