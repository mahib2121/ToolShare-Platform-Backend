// Seeds demo categories, a demo owner and approved tools, so the catalogue
// isn't empty in a fresh database.
//
//   npm run seed:demo
//
// Safe to run more than once: categories, the owner and tools are matched by
// name/email and only missing ones are inserted.
//
// Demo owner login: demo.owner@toolshare.dev / DemoOwner123
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../app.module';
import { CategoryEntity } from '../owner/entity/category.entity';
import { OwnerEntity } from '../owner/entity/owner.entity';
import { ToolEntity, ToolStatus } from '../owner/entity/tool.entity';

const DEMO_OWNER = {
  name: 'ToolShare Demo Owner',
  email: 'demo.owner@toolshare.dev',
  password: 'DemoOwner123',
  phone: '01700000000',
  nidNumber: '1990123456789',
};

const img = (text: string) =>
  `https://placehold.co/600x400/png?text=${encodeURIComponent(text)}`;

const CATEGORIES = [
  'Power Tools',
  'Hand Tools',
  'Gardening & Outdoor',
  'Cleaning Equipment',
  'Ladders & Scaffolding',
  'Painting & Decorating',
  'Plumbing',
  'Electrical & Testing',
  'Automotive',
  'Measuring & Layout',
];

type DemoTool = {
  tool_name: string;
  description: string;
  brand: string;
  condition: string;
  rental_price_per_day: number;
  location: string;
  category: string;
};

const TOOLS: DemoTool[] = [
  // Power Tools
  {
    tool_name: 'Cordless Drill Driver 18V',
    description:
      'Two-speed cordless drill with 2 batteries, charger and a 30-piece bit set. Good for furniture assembly and drilling wood, metal and plaster.',
    brand: 'Bosch',
    condition: 'Like New',
    rental_price_per_day: 350,
    location: 'Dhanmondi, Dhaka',
    category: 'Power Tools',
  },
  {
    tool_name: 'Hammer Drill 750W',
    description:
      'Corded hammer drill for concrete and brick walls. Comes with masonry bits (6–12 mm) and a depth gauge.',
    brand: 'Makita',
    condition: 'Good',
    rental_price_per_day: 400,
    location: 'Mirpur, Dhaka',
    category: 'Power Tools',
  },
  {
    tool_name: 'Angle Grinder 4"',
    description:
      'Compact angle grinder for cutting tiles, metal and grinding welds. Cutting and grinding discs included; wear the supplied guard.',
    brand: 'DeWalt',
    condition: 'Good',
    rental_price_per_day: 300,
    location: 'Uttara, Dhaka',
    category: 'Power Tools',
  },
  {
    tool_name: 'Circular Saw 7-1/4"',
    description:
      'Powerful circular saw for straight cuts in plywood and timber. Adjustable bevel and depth, with a spare blade.',
    brand: 'Makita',
    condition: 'Very Good',
    rental_price_per_day: 500,
    location: 'Gulshan, Dhaka',
    category: 'Power Tools',
  },
  {
    tool_name: 'Jigsaw 650W',
    description:
      'Variable-speed jigsaw for curved cuts in wood, laminate and thin metal. Includes 5 assorted blades.',
    brand: 'Bosch',
    condition: 'Good',
    rental_price_per_day: 300,
    location: 'Bashundhara, Dhaka',
    category: 'Power Tools',
  },
  // Hand Tools
  {
    tool_name: 'Complete Socket Set (94 pcs)',
    description:
      'Metric and imperial sockets with ratchets, extensions and a carry case. Ideal for bike, car and home repairs.',
    brand: 'Stanley',
    condition: 'Like New',
    rental_price_per_day: 200,
    location: 'Mohammadpur, Dhaka',
    category: 'Hand Tools',
  },
  {
    tool_name: 'Household Tool Kit (45 pcs)',
    description:
      'Hammer, screwdrivers, pliers, adjustable wrench, tape measure and utility knife in one case. Perfect for moving day.',
    brand: 'Tolsen',
    condition: 'Good',
    rental_price_per_day: 150,
    location: 'Banani, Dhaka',
    category: 'Hand Tools',
  },
  {
    tool_name: 'Pipe Wrench 18"',
    description:
      'Heavy-duty cast iron pipe wrench for gripping and turning pipes and fittings up to 2".',
    brand: 'Ridgid',
    condition: 'Good',
    rental_price_per_day: 100,
    location: 'Chattogram',
    category: 'Hand Tools',
  },
  // Gardening & Outdoor
  {
    tool_name: 'Electric Lawn Mower',
    description:
      '1400W electric mower with 32 cm cutting width and 30 L grass box. Suits small to medium lawns.',
    brand: 'Bosch',
    condition: 'Very Good',
    rental_price_per_day: 600,
    location: 'Baridhara, Dhaka',
    category: 'Gardening & Outdoor',
  },
  {
    tool_name: 'Hedge Trimmer 500W',
    description:
      'Lightweight electric hedge trimmer with 50 cm dual-action blade for shaping hedges and shrubs.',
    brand: 'Black+Decker',
    condition: 'Good',
    rental_price_per_day: 350,
    location: 'Sylhet',
    category: 'Gardening & Outdoor',
  },
  {
    tool_name: 'Petrol Chainsaw 16"',
    description:
      'For felling small trees and cutting firewood. Chain freshly sharpened; safety gloves and goggles included.',
    brand: 'Husqvarna',
    condition: 'Good',
    rental_price_per_day: 900,
    location: 'Gazipur',
    category: 'Gardening & Outdoor',
  },
  {
    tool_name: 'Garden Tool Set',
    description:
      'Spade, rake, hoe, hand trowel, pruning shears and gloves. Everything for planting a balcony or rooftop garden.',
    brand: 'Fiskars',
    condition: 'Good',
    rental_price_per_day: 150,
    location: 'Khilgaon, Dhaka',
    category: 'Gardening & Outdoor',
  },
  // Cleaning Equipment
  {
    tool_name: 'High-Pressure Washer 1800W',
    description:
      'Cleans cars, driveways, rooftops and walls. 130 bar pressure, 8 m hose and a patio-cleaning attachment.',
    brand: 'Karcher',
    condition: 'Like New',
    rental_price_per_day: 700,
    location: 'Uttara, Dhaka',
    category: 'Cleaning Equipment',
  },
  {
    tool_name: 'Wet & Dry Vacuum 30L',
    description:
      'Shop vacuum that picks up water, dust and debris after renovation work. Blower function included.',
    brand: 'Karcher',
    condition: 'Good',
    rental_price_per_day: 450,
    location: 'Dhanmondi, Dhaka',
    category: 'Cleaning Equipment',
  },
  {
    tool_name: 'Carpet Steam Cleaner',
    description:
      'Deep-cleans carpets, rugs and sofas. Comes with upholstery tool and a bottle of cleaning solution.',
    brand: 'Bissell',
    condition: 'Very Good',
    rental_price_per_day: 650,
    location: 'Gulshan, Dhaka',
    category: 'Cleaning Equipment',
  },
  // Ladders & Scaffolding
  {
    tool_name: 'Aluminium Extension Ladder 24ft',
    description:
      'Two-section extension ladder with anti-slip feet. Reaches second-floor windows and gutters.',
    brand: 'Werner',
    condition: 'Good',
    rental_price_per_day: 400,
    location: 'Mirpur, Dhaka',
    category: 'Ladders & Scaffolding',
  },
  {
    tool_name: 'Folding Step Ladder 6-Step',
    description:
      'Sturdy step ladder with tool tray, for painting, changing bulbs and reaching high shelves.',
    brand: 'Little Giant',
    condition: 'Like New',
    rental_price_per_day: 200,
    location: 'Bashundhara, Dhaka',
    category: 'Ladders & Scaffolding',
  },
  // Painting & Decorating
  {
    tool_name: 'Airless Paint Sprayer',
    description:
      'Paints walls and fences much faster than a roller. Adjustable pressure, 2 tips and cleaning kit included.',
    brand: 'Graco',
    condition: 'Very Good',
    rental_price_per_day: 800,
    location: 'Banani, Dhaka',
    category: 'Painting & Decorating',
  },
  {
    tool_name: 'Wallpaper Steamer',
    description:
      'Removes old wallpaper quickly with steam. 4 L tank gives about 80 minutes of continuous steam.',
    brand: 'Wagner',
    condition: 'Good',
    rental_price_per_day: 350,
    location: 'Chattogram',
    category: 'Painting & Decorating',
  },
  // Plumbing
  {
    tool_name: 'Drain Snake / Auger 25ft',
    description:
      'Manual drain auger for clearing blocked sinks, showers and toilets without chemicals.',
    brand: 'Ridgid',
    condition: 'Good',
    rental_price_per_day: 200,
    location: 'Mohammadpur, Dhaka',
    category: 'Plumbing',
  },
  {
    tool_name: 'PPR Pipe Welding Machine',
    description:
      'Heat fusion welder for PPR water pipes, with 20–63 mm dies, stand and pipe cutter.',
    brand: 'Ingco',
    condition: 'Good',
    rental_price_per_day: 450,
    location: 'Narayanganj',
    category: 'Plumbing',
  },
  // Electrical & Testing
  {
    tool_name: 'Digital Multimeter',
    description:
      'Auto-ranging multimeter for voltage, current, resistance and continuity. Test leads and spare batteries included.',
    brand: 'Fluke',
    condition: 'Like New',
    rental_price_per_day: 250,
    location: 'Uttara, Dhaka',
    category: 'Electrical & Testing',
  },
  {
    tool_name: 'Portable Generator 2.5kVA',
    description:
      'Petrol generator to keep lights, fans and a fridge running during load-shedding or at outdoor events.',
    brand: 'Honda',
    condition: 'Good',
    rental_price_per_day: 1500,
    location: 'Gulshan, Dhaka',
    category: 'Electrical & Testing',
  },
  // Automotive
  {
    tool_name: 'Hydraulic Floor Jack 3 Ton',
    description:
      'Low-profile trolley jack for cars and SUVs. Includes two matching jack stands.',
    brand: 'Torin',
    condition: 'Good',
    rental_price_per_day: 300,
    location: 'Tejgaon, Dhaka',
    category: 'Automotive',
  },
  {
    tool_name: 'Car Battery Jump Starter',
    description:
      'Portable lithium jump starter (1000A peak) with USB charging and built-in torch.',
    brand: 'NOCO',
    condition: 'Like New',
    rental_price_per_day: 250,
    location: 'Dhanmondi, Dhaka',
    category: 'Automotive',
  },
  // Measuring & Layout
  {
    tool_name: 'Laser Distance Meter 50m',
    description:
      'Measures rooms in seconds, with area and volume calculation. Great for flat hunting and renovation quotes.',
    brand: 'Bosch',
    condition: 'Like New',
    rental_price_per_day: 200,
    location: 'Banani, Dhaka',
    category: 'Measuring & Layout',
  },
  {
    tool_name: 'Self-Levelling Cross Line Laser',
    description:
      'Projects horizontal and vertical lines for hanging shelves, tiling and installing cabinets. Tripod included.',
    brand: 'DeWalt',
    condition: 'Very Good',
    rental_price_per_day: 350,
    location: 'Mirpur, Dhaka',
    category: 'Measuring & Layout',
  },
];

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const ds = app.get(DataSource);
    const categoryRepo = ds.getRepository(CategoryEntity);
    const ownerRepo = ds.getRepository(OwnerEntity);
    const toolRepo = ds.getRepository(ToolEntity);

    // Categories
    const categories = new Map<string, CategoryEntity>();
    let newCategories = 0;
    for (const name of CATEGORIES) {
      let category = await categoryRepo.findOne({ where: { name } });
      if (!category) {
        category = await categoryRepo.save(categoryRepo.create({ name }));
        newCategories++;
      }
      categories.set(name, category);
    }

    // Demo owner
    let owner = await ownerRepo.findOne({
      where: { email: DEMO_OWNER.email },
    });
    if (!owner) {
      owner = await ownerRepo.save(
        ownerRepo.create({
          name: DEMO_OWNER.name,
          email: DEMO_OWNER.email,
          password: await bcrypt.hash(DEMO_OWNER.password, 10),
          phone: DEMO_OWNER.phone,
          nidNumber: DEMO_OWNER.nidNumber,
          profile_image: img('Demo Owner'),
          role: 'owner',
        }),
      );
    }

    // Tools
    let newTools = 0;
    for (const t of TOOLS) {
      const exists = await toolRepo.findOne({
        where: { tool_name: t.tool_name, owner: { id: owner.id } },
      });
      if (exists) continue;

      const { category, ...fields } = t;
      await toolRepo.save(
        toolRepo.create({
          ...fields,
          tool_image: img(t.tool_name),
          status: ToolStatus.APPROVED,
          is_available: true,
          category_id: categories.get(category).id,
          owner,
        }),
      );
      newTools++;
    }

    console.log(
      `Seed done: ${newCategories} new categories (${CATEGORIES.length} total), ` +
        `${newTools} new tools (${TOOLS.length} total), demo owner ${DEMO_OWNER.email}.`,
    );
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
