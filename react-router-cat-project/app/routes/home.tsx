import type { Route } from "./+types/home";
import { Cat } from "../cat/Cat";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Le chat" },
    { name: "description", content: "Un chat qui se promène et chasse une souris" },
  ];
}

export default function Home() {
  return <Cat />;
}
