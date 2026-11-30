export interface Song { title: string; url: string }
export interface SongGroup { id: string; name: string; tracks: Song[] }
export interface Photo { src: string; date?: string; album?: string; caption?: string; alt?: string }
export interface GateInfo { title: string; prompt: string; hint: string }
