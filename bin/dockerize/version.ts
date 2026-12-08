import fs from "fs"
import * as Path from "path";
import {spawnSync} from "child_process";

export type AppVersionOptions = {
    project:string,
    readonly:boolean,
    context?:any,
    modes?:{
        prod?:"prod"|string,
        dev?:"dev"|string
    }
}
export class AppVersion<M extends string> {
    private _NUMBER:string;
    private readonly _project:string;
    private readonly _GIT_REVISION:string;
    private readonly _GIT_TAG:string;
    private readonly _IS_GIT:boolean;

    private options:AppVersionOptions;
    constructor( opts:AppVersionOptions ) {
        this._project = opts.project;
        if( !opts.modes ) opts.modes = {};
        if( !opts.context ) opts.context = {};

        if( !opts.modes.prod ) opts.modes.prod = "prod";
        if( !opts.modes.dev ) opts.modes.dev = "dev";
        if( !opts.context.mode ) opts.context.mode = opts.modes.dev;

        this.options = opts;
        let versionFile = Path.join( this._project, "VERSION");
        if( !fs.existsSync( versionFile ) ){
            if( opts.readonly ){
                // Skip this directory if readonly and VERSION doesn't exist
                this._NUMBER = "v1.0.0";
            } else {
                try {
                    fs.mkdirSync( this._project, { recursive: true });
                    fs.writeFileSync( versionFile, "v1.0.0" );
                }catch (e) {
                    console.log( e );
                }
                this._NUMBER = "v1.0.0";
            }
        } else {
            this._NUMBER = fs.readFileSync( versionFile ).toString("utf-8")
                .trim()
                .split("\n")
                .map( value => value.trim() )
                .filter( value => value.length )
                [ 0 ];
        }

        if( !this._NUMBER.startsWith("v") ) this._NUMBER = `v${this._NUMBER}`;


        let response = spawnSync( "git", [ "rev-list", "--count", "--all" ], {
            cwd: opts.project
        });

        if( response.status === 0 && !!response.stdout.toString().trim() ){
            this._IS_GIT = true;
            this._GIT_REVISION = `R${response.stdout.toString().trim()}`;
            if( !this.options.readonly ) fs.writeFileSync( Path.join( this._project, "REVISION" ), this._GIT_REVISION );

            let tag = spawnSync( "git", [ "rev-parse", "origin/main" ]);
            this._GIT_TAG = `T${tag.stdout.toString().trim()}`;
            if( !this.options.readonly ) fs.writeFileSync( Path.join( this._project, "TAG" ), this._GIT_TAG );
        }

        if( this._IS_GIT ){
            let submodule = spawnSync( "git", [ "rev-parse", "--show-superproject-working-tree" ]);
            if( submodule.status === 0 && response.stdout.toString().trim()) {

            }
        }

        if( !this._GIT_TAG && fs.existsSync( Path.join( this._project, "TAG" ) ) ){
            this._GIT_TAG = fs.readFileSync( Path.join( this._project, "TAG" ) ).toString().trim();
        }

        if( !this._GIT_REVISION && fs.existsSync( Path.join( this._project, "REVISION" ) ) ){
            this._GIT_REVISION = fs.readFileSync( Path.join( this._project, "REVISION" ) ).toString().trim();
        }
    };

    get NUMBER(){
        return this._NUMBER;
    }


    get LOOK(){
        return Path.join( this._project, "/VERSION.lock" )
    }

    looked(){
        return fs.existsSync( this.LOOK );
    } get REVISION(){
        return this._GIT_REVISION
    }
    unlock(){
        if( fs.existsSync( this.LOOK ) ) fs.unlinkSync( this.LOOK );
    }

    increment(){
        if( this.options.readonly ) return false;
        let currentBranch = spawnSync( "git", ["branch", "--show-current"], {
            //language=file-reference
            cwd: this._project
        })

        if( currentBranch.error ){
            console.error( currentBranch.error );
            return  false;
        }
        if( currentBranch.status !== 0 ) return false;
        let branch = currentBranch.stdout.toString().trim();

        console.log(  `Current branch is ${ branch }` );
        // if( currentBranch.stdout.toString().trim() !== "main" ) return false;
        if(  this.looked() ) return false;
        fs.writeFileSync( this.LOOK, "" );
        let versionsParts = this.NUMBER.split("." ).map( value => Number(value ) );
        versionsParts[2]++;
        this._NUMBER = versionsParts.join(".");
        if( !this._NUMBER.startsWith("v") ) this._NUMBER = `v${this._NUMBER}`;

        fs.writeFileSync( Path.join( this._project, "VERSION"), this.NUMBER );
        return true;
    }
    get TAG(){
        if( !this.isGit ) return this.TAG_REV;
        else if( this.options.context.mode !== this.options.modes.dev ) return this.TAG_REV;
        return `${this.TAG_REV}`
    } get TAG_REV(){
        if( !!this._GIT_REVISION && !! this._GIT_TAG ) return `${ this.NUMBER }-${ this._GIT_REVISION }-${ this._GIT_TAG }`;
        else if(!!this._GIT_TAG ) return `${ this.NUMBER }-${ this._GIT_TAG }`;
        else if(!!this._GIT_REVISION ) return `${ this.NUMBER }-${ this._GIT_REVISION }`;
        else  return `${this.NUMBER}`;
    } get VERSION_CODE(){
        if( !this._GIT_REVISION ) return `${ this.NUMBER }`
        else return `${this.NUMBER}-${ this._GIT_REVISION}`
    } get isGit(){
        return !!this._IS_GIT;
    } get GIT_TAG(){
        return this._GIT_TAG;
    } weightOf( versionCode:string ){
        let match = versionCode.match(/v(\d+)\.(\d+)\.(\d+)-R(\d+)/);
        if( !match ) match = versionCode.match(/v(\d+)\.(\d+)\.(\d+)/);
        if( !match ) return null;
        return match.filter( (value, index) => index > 0 )
            .map( value => {
                if( !value ) return null;
                let number = Number( value );
                if( !Number.isSafeInteger( number ) ) return null;
                return number;
            }).filter( value => {
                return value !== null && value !== undefined;
            });
    } get VERSION_WEIGHT(){
        return this.weightOf( this.VERSION_CODE );
    } compare ( left:string, right:string ):[number,number,'R'|'L'|'E' ]{
        let leftWeight = this.weightOf( left );
        let rightWeight = this.weightOf( right );
        if( !leftWeight ) leftWeight = [];
        if( !rightWeight ) rightWeight = [];

        let max= leftWeight.length;
        if( max < rightWeight.length ) max = rightWeight.length;

        for (let i = 0; i < max; i++) {
            if( !!rightWeight[i] && !leftWeight[i] ) return [ -1, 1, 'R' ];
            else if( !!leftWeight[i] && !rightWeight[i] ) return [ 1, -1, 'L']
            else if( rightWeight[i] > leftWeight[i]) return [ -1, 1, 'R'];
            else if( rightWeight[i] < leftWeight[i]) return [ 1, -1, 'L' ]
        }

        return [ 0, 0, 'E'];
    } compareTo( right:string ){
        return this.compare( this.VERSION_CODE, right );
    } compareFrom( left:string ){
        return this.compare( left, this.VERSION_CODE );
    }
}



