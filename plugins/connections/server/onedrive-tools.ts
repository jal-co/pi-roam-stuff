// OneDrive, for reading alone: Pi doesn't even ask Microsoft for more.
import { isRecord } from "../json.ts";
import { ServiceError } from "./failures.ts";
import { contentOf, mustBeReadable } from "./file-text.ts";
import {
	answer,
	type GraphTools,
	LIMIT,
	limitOf,
	listIn,
	NEXT,
	nextOf,
	part,
	quoted,
	string,
	takes,
	textIn,
	tidy,
} from "./graph.ts";
import { publicFetch } from "./net.ts";

type Json = Record<string, unknown>;

const MOST_BYTES = 20 * 1024 * 1024;
const LOAD_MS = 120_000;
const FILE = string("The file's id, from search_files or list_folder");
const DRIVE = string("The driveId that came with the id. Left out: the person's own OneDrive");
const DETAILS = "id,name,size,file,folder,parentReference,lastModifiedDateTime,lastModifiedBy,webUrl,remoteItem";

const itemOf = (item: Json): Json => {
	// A file someone else shared stands in the list as a pointer to where it really is.
	const real = isRecord(item.remoteItem) ? { ...item, ...item.remoteItem, name: item.name } : item;
	const { file, folder, id, lastModifiedBy, lastModifiedDateTime, name, parentReference, size, webUrl } = real as Json;
	const parent = isRecord(parentReference) ? parentReference : {};
	const by = isRecord(lastModifiedBy) && isRecord(lastModifiedBy.user) ? lastModifiedBy.user : {};
	const [, path = ""] = /root:(.*)$/.exec(textIn(parent.path)) ?? [];
	let where = path;
	try {
		where = decodeURIComponent(path);
	} catch {
		// As it came.
	}
	return tidy({
		id,
		driveId: parent.driveId,
		name,
		folder: isRecord(folder) ? { items: folder.childCount } : undefined,
		type: isRecord(file) ? file.mimeType : undefined,
		size,
		in: where,
		changed: lastModifiedDateTime,
		changedBy: by.displayName,
		link: webUrl,
	});
};
const at = ({ driveId, fileId }: Json) =>
	driveId === undefined ? `/me/drive/items/${part(fileId)}` : `/drives/${part(driveId)}/items/${part(fileId)}`;

export const ONEDRIVE: GraphTools = {
	search_files: {
		description: "Files and folders in the person's OneDrive by name and by what stands in them.",
		schema: takes({ query: string("A few words, not a sentence"), limit: LIMIT, next: NEXT }, "query"),
		run: async (args, graph) => {
			const path = `/me/drive/root/search(q=${encodeURIComponent(quoted(args.query))})`;
			const found = await graph.page(path, { $select: DETAILS, $top: limitOf(args) }, args.next);
			return answer({ files: listIn(found).map(itemOf), ...nextOf(path, found) });
		},
	},
	list_folder: {
		description: "What is in a folder of OneDrive. Without folderId the top one.",
		schema: takes({ folderId: string("The folder's id"), driveId: DRIVE, limit: LIMIT, next: NEXT }),
		run: async (args, graph) => {
			const { driveId, folderId, next } = args;
			if (driveId !== undefined && folderId === undefined)
				throw new ServiceError("Give the folderId that goes with the driveId", undefined, true);
			const path =
				folderId === undefined ? "/me/drive/root/children" : `${at({ driveId, fileId: folderId })}/children`;
			const found = await graph.page(path, { $select: DETAILS, $top: limitOf(args) }, next);
			return answer({ files: listIn(found).map(itemOf), ...nextOf(path, found) });
		},
	},
	get_file: {
		description: "What a file is called, where it is, who changed it last and its link. Not what stands in it.",
		schema: takes({ fileId: FILE, driveId: DRIVE }, "fileId"),
		run: async (args, graph) => answer(itemOf(await graph.get(at(args), { $select: DETAILS }))),
	},
	read_file: {
		description:
			"The text of a Word, Excel, PowerPoint or text file, or a picture to look at. PDF files can't be read yet.",
		schema: takes(
			{
				fileId: FILE,
				driveId: DRIVE,
				from: {
					type: "integer",
					minimum: 0,
					description: "To go on in a long text: the goesOnAt of the answer before",
				},
			},
			"fileId",
		),
		run: async (args, graph) => {
			const path = at(args);
			const { file, name, size, webUrl } = await graph.get(path, { $select: "name,size,file,webUrl" });
			if (!isRecord(file)) throw new ServiceError("This is a folder: use list_folder", undefined, true);
			const given = { name: textIn(name), type: textIn(file.mimeType), link: textIn(webUrl) };
			mustBeReadable(given);
			if (Number(size) > MOST_BYTES)
				throw new ServiceError(
					`This file is too large for Pi. The person can open it: ${given.link}`,
					undefined,
					true,
				);
			// The address holds the permission itself, for a few minutes: the sign-in doesn't go there.
			const response = await publicFetch(await graph.whereIs(`${path}/content`), {
				signal: AbortSignal.timeout(LOAD_MS),
			});
			if (!response.ok) throw new ServiceError("Microsoft didn't hand out the file", response.status, true);
			const bytes = Buffer.from(await response.arrayBuffer());
			return contentOf(given, bytes, Number(args.from ?? 0));
		},
	},
};
