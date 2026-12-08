import type {Metadata} from "next";
import CargoDesigner from "@/components/CargoDesigner";
export const metadata:Metadata={title:"Cargo Box Editor | Perry3D",description:"Ontwerp modulaire 3D-printbare boxen met uitschuifbare lades."};
export default function CargoPage(){return <CargoDesigner/>}
