import * as vscode from 'vscode';

export class Logger {
    private static outputChannel: vscode.OutputChannel | null = null;
    private static readonly CHANNEL_NAME = 'File Coverage';

    private static getOutputChannel(): vscode.OutputChannel {
        if (!Logger.outputChannel) {
            Logger.outputChannel = vscode.window.createOutputChannel(Logger.CHANNEL_NAME);
        }
        return Logger.outputChannel;
    }

    public static info(message: string, ...args: any[]): void {
        const timestamp = new Date().toISOString();
        const formattedMessage = `[${timestamp}] INFO: ${message}`;

        console.log(formattedMessage, ...args);
        Logger.getOutputChannel().appendLine(formattedMessage);

        if (args.length > 0) {
            Logger.getOutputChannel().appendLine(`Details: ${JSON.stringify(args, null, 2)}`);
        }
    }

    public static warn(message: string, ...args: any[]): void {
        const timestamp = new Date().toISOString();
        const formattedMessage = `[${timestamp}] WARN: ${message}`;

        console.warn(formattedMessage, ...args);
        Logger.getOutputChannel().appendLine(formattedMessage);

        if (args.length > 0) {
            Logger.getOutputChannel().appendLine(`Details: ${JSON.stringify(args, null, 2)}`);
        }
    }

    public static error(message: string, error?: any): void {
        const timestamp = new Date().toISOString();
        const formattedMessage = `[${timestamp}] ERROR: ${message}`;

        console.error(formattedMessage, error);
        Logger.getOutputChannel().appendLine(formattedMessage);

        if (error) {
            if (error instanceof Error) {
                Logger.getOutputChannel().appendLine(`Error: ${error.message}`);
                if (error.stack) {
                    Logger.getOutputChannel().appendLine(`Stack: ${error.stack}`);
                }
            } else {
                Logger.getOutputChannel().appendLine(
                    `Error Details: ${JSON.stringify(error, null, 2)}`
                );
            }
        }
    }

    public static debug(message: string, ...args: any[]): void {
        if (process.env.NODE_ENV === 'development') {
            const timestamp = new Date().toISOString();
            const formattedMessage = `[${timestamp}] DEBUG: ${message}`;

            console.debug(formattedMessage, ...args);
            Logger.getOutputChannel().appendLine(formattedMessage);

            if (args.length > 0) {
                Logger.getOutputChannel().appendLine(`Details: ${JSON.stringify(args, null, 2)}`);
            }
        }
    }

    public static show(): void {
        Logger.getOutputChannel().show();
    }

    public static dispose(): void {
        if (Logger.outputChannel) {
            Logger.outputChannel.dispose();
            Logger.outputChannel = null;
        }
    }
}
