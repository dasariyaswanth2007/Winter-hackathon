import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const sns = new SNSClient({});

export const handler = async (event) => {
  const topicArn = process.env.SNS_TOPIC_ARN;
  const results = [];

  for (const record of event.Records || []) {
    const payload = JSON.parse(record.body || '{}');
    console.log('Processing Blanket Run async event:', JSON.stringify(payload));

    if (!topicArn) {
      results.push({ messageId: record.messageId, status: 'SKIPPED_NO_TOPIC' });
      continue;
    }

    await sns.send(
      new PublishCommand({
        TopicArn: topicArn,
        Subject: `Blanket Run Alert: ${payload.eventType || 'UPDATE'}`,
        Message: JSON.stringify(payload, null, 2),
      })
    );
    results.push({ messageId: record.messageId, status: 'PUBLISHED_TO_SNS' });
  }

  return { processed: results.length, results };
};

