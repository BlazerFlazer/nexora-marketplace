import {
  Apple, Armchair, Box, Car, Compass, Cpu, Dumbbell, Flower2, Gamepad2, Heart, Lamp, LayoutGrid, PackageCheck,
  PersonStanding, Rocket, Scale, Shirt, Smartphone, Sparkles, Watch, type LucideIcon,
} from "lucide-react";

/** Explicit icon registry — avoids pulling the whole lucide namespace into client bundles. */
export const ICONS: Record<string, LucideIcon> = {
  Apple, Armchair, Box, Car, Compass, Cpu, Dumbbell, Flower2, Gamepad2, Heart, Lamp, LayoutGrid, PackageCheck,
  PersonStanding, Rocket, Scale, Shirt, Smartphone, Sparkles, Watch,
};

export function iconFor(name: string): LucideIcon {
  return ICONS[name] ?? Box;
}
