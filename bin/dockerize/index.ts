import { AppVersion } from "./version";
import * as fs from "node:fs";
import * as Path from "node:path";

if( !process.env.IMAGES ) {
    console.log( "Diretorio de imagem não foi expecificado!")
    process.exit(0)
}

fs.readdirSync( process.env.IMAGES ).forEach( value => {
    if( !fs.statSync( Path.join( process.env.IMAGES, value ) ).isDirectory() ) return;

    const VERSION = new AppVersion<any>({
        project: Path.join( process.env.IMAGES, value ),
        readonly: true,
        context: {},
        modes: { dev: "dev",  prod: "prod" }
    });
})

