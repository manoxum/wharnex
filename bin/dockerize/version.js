"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppVersion = void 0;
const fs_1 = __importDefault(require("fs"));
const Path = __importStar(require("path"));
const child_process_1 = require("child_process");
class AppVersion {
    constructor(opts) {
        this._project = opts.project;
        if (!opts.modes)
            opts.modes = {};
        if (!opts.context)
            opts.context = {};
        if (!opts.modes.prod)
            opts.modes.prod = "prod";
        if (!opts.modes.dev)
            opts.modes.dev = "dev";
        if (!opts.context.mode)
            opts.context.mode = opts.modes.dev;
        this.options = opts;
        let versionFile = Path.join(this._project, "VERSION");
        if (!fs_1.default.existsSync(versionFile)) {
            if (opts.readonly) {
                // Skip this directory if readonly and VERSION doesn't exist
                this._NUMBER = "v1.0.0";
            }
            else {
                try {
                    fs_1.default.mkdirSync(this._project, { recursive: true });
                    fs_1.default.writeFileSync(versionFile, "v1.0.0");
                }
                catch (e) {
                    console.log(e);
                }
                this._NUMBER = "v1.0.0";
            }
        }
        else {
            this._NUMBER = fs_1.default.readFileSync(versionFile).toString("utf-8")
                .trim()
                .split("\n")
                .map(value => value.trim())
                .filter(value => value.length)[0];
        }
        if (!this._NUMBER.startsWith("v"))
            this._NUMBER = `v${this._NUMBER}`;
        let response = (0, child_process_1.spawnSync)("git", ["rev-list", "--count", "--all"], {
            cwd: opts.project
        });
        if (response.status === 0 && !!response.stdout.toString().trim()) {
            this._IS_GIT = true;
            this._GIT_REVISION = `R${response.stdout.toString().trim()}`;
            if (!this.options.readonly)
                fs_1.default.writeFileSync(Path.join(this._project, "REVISION"), this._GIT_REVISION);
            let tag = (0, child_process_1.spawnSync)("git", ["rev-parse", "origin/main"]);
            this._GIT_TAG = `T${tag.stdout.toString().trim()}`;
            if (!this.options.readonly)
                fs_1.default.writeFileSync(Path.join(this._project, "TAG"), this._GIT_TAG);
        }
        if (this._IS_GIT) {
            let submodule = (0, child_process_1.spawnSync)("git", ["rev-parse", "--show-superproject-working-tree"]);
            if (submodule.status === 0 && response.stdout.toString().trim()) {
            }
        }
        if (!this._GIT_TAG && fs_1.default.existsSync(Path.join(this._project, "TAG"))) {
            this._GIT_TAG = fs_1.default.readFileSync(Path.join(this._project, "TAG")).toString().trim();
        }
        if (!this._GIT_REVISION && fs_1.default.existsSync(Path.join(this._project, "REVISION"))) {
            this._GIT_REVISION = fs_1.default.readFileSync(Path.join(this._project, "REVISION")).toString().trim();
        }
    }
    ;
    get NUMBER() {
        return this._NUMBER;
    }
    get LOOK() {
        return Path.join(this._project, "/VERSION.lock");
    }
    looked() {
        return fs_1.default.existsSync(this.LOOK);
    }
    get REVISION() {
        return this._GIT_REVISION;
    }
    unlock() {
        if (fs_1.default.existsSync(this.LOOK))
            fs_1.default.unlinkSync(this.LOOK);
    }
    increment() {
        if (this.options.readonly)
            return false;
        let currentBranch = (0, child_process_1.spawnSync)("git", ["branch", "--show-current"], {
            //language=file-reference
            cwd: this._project
        });
        if (currentBranch.error) {
            console.error(currentBranch.error);
            return false;
        }
        if (currentBranch.status !== 0)
            return false;
        let branch = currentBranch.stdout.toString().trim();
        console.log(`Current branch is ${branch}`);
        // if( currentBranch.stdout.toString().trim() !== "main" ) return false;
        if (this.looked())
            return false;
        fs_1.default.writeFileSync(this.LOOK, "");
        let versionsParts = this.NUMBER.split(".").map(value => Number(value));
        versionsParts[2]++;
        this._NUMBER = versionsParts.join(".");
        if (!this._NUMBER.startsWith("v"))
            this._NUMBER = `v${this._NUMBER}`;
        fs_1.default.writeFileSync(Path.join(this._project, "VERSION"), this.NUMBER);
        return true;
    }
    get TAG() {
        if (!this.isGit)
            return this.TAG_REV;
        else if (this.options.context.mode !== this.options.modes.dev)
            return this.TAG_REV;
        return `${this.TAG_REV}`;
    }
    get TAG_REV() {
        if (!!this._GIT_REVISION && !!this._GIT_TAG)
            return `${this.NUMBER}-${this._GIT_REVISION}-${this._GIT_TAG}`;
        else if (!!this._GIT_TAG)
            return `${this.NUMBER}-${this._GIT_TAG}`;
        else if (!!this._GIT_REVISION)
            return `${this.NUMBER}-${this._GIT_REVISION}`;
        else
            return `${this.NUMBER}`;
    }
    get VERSION_CODE() {
        if (!this._GIT_REVISION)
            return `${this.NUMBER}`;
        else
            return `${this.NUMBER}-${this._GIT_REVISION}`;
    }
    get isGit() {
        return !!this._IS_GIT;
    }
    get GIT_TAG() {
        return this._GIT_TAG;
    }
    weightOf(versionCode) {
        let match = versionCode.match(/v(\d+)\.(\d+)\.(\d+)-R(\d+)/);
        if (!match)
            match = versionCode.match(/v(\d+)\.(\d+)\.(\d+)/);
        if (!match)
            return null;
        return match.filter((value, index) => index > 0)
            .map(value => {
            if (!value)
                return null;
            let number = Number(value);
            if (!Number.isSafeInteger(number))
                return null;
            return number;
        }).filter(value => {
            return value !== null && value !== undefined;
        });
    }
    get VERSION_WEIGHT() {
        return this.weightOf(this.VERSION_CODE);
    }
    compare(left, right) {
        let leftWeight = this.weightOf(left);
        let rightWeight = this.weightOf(right);
        if (!leftWeight)
            leftWeight = [];
        if (!rightWeight)
            rightWeight = [];
        let max = leftWeight.length;
        if (max < rightWeight.length)
            max = rightWeight.length;
        for (let i = 0; i < max; i++) {
            if (!!rightWeight[i] && !leftWeight[i])
                return [-1, 1, 'R'];
            else if (!!leftWeight[i] && !rightWeight[i])
                return [1, -1, 'L'];
            else if (rightWeight[i] > leftWeight[i])
                return [-1, 1, 'R'];
            else if (rightWeight[i] < leftWeight[i])
                return [1, -1, 'L'];
        }
        return [0, 0, 'E'];
    }
    compareTo(right) {
        return this.compare(this.VERSION_CODE, right);
    }
    compareFrom(left) {
        return this.compare(left, this.VERSION_CODE);
    }
}
exports.AppVersion = AppVersion;
//# sourceMappingURL=version.js.map